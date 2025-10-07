/**
 * Chat WebSocket Handler
 * Real-time chat for livestreams with profanity filter and moderation
 */

import { WebSocket, WebSocketServer } from 'ws';
import { logger } from '@observability/logger.js';
import { RateLimitService } from '@application/services/rate-limit-service.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface ChatMessage {
  id: string;
  livestreamId: string;
  userId: string;
  username: string;
  message: string;
  timestamp: Date;
  isDeleted?: boolean;
  isModerator?: boolean;
}

export interface ChatConnection {
  ws: WebSocket;
  userId: string;
  livestreamId: string;
  connectedAt: Date;
}

/**
 * Chat WebSocket Handler
 * Manages real-time chat for livestreams
 */
export class ChatWebSocketHandler {
  private readonly wss: WebSocketServer;
  private readonly connections: Map<string, ChatConnection> = new Map();
  private readonly rateLimiter: RateLimitService;
  private readonly cache: CacheService;
  
  // Profanity filter (simple word list - in production use library like 'bad-words')
  private readonly profanityList = [
    'badword1',
    'badword2',
    // ... extensive list
  ];

  constructor(
    port: number,
    rateLimiter: RateLimitService,
    cache: CacheService,
  ) {
    this.rateLimiter = rateLimiter;
    this.cache = cache;

    // Create WebSocket server
    this.wss = new WebSocketServer({ port });

    this.wss.on('connection', this.handleConnection.bind(this));
    this.wss.on('error', error => {
      logger.error({ error }, 'WebSocket server error');
    });

    logger.info({ port }, 'Chat WebSocket server started');
  }

  /**
   * Handle new WebSocket connection
   */
  private handleConnection(ws: WebSocket, request: any): void {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const livestreamId = url.searchParams.get('livestreamId');
    const userId = url.searchParams.get('userId');
    const token = url.searchParams.get('token');

    if (!livestreamId || !userId || !token) {
      ws.close(4000, 'Missing required parameters');
      return;
    }

    // Verify token (in production, validate JWT)
    // For now, simple check
    if (!this.verifyToken(token, userId)) {
      ws.close(4001, 'Invalid token');
      return;
    }

    // Create connection
    const connectionId = `${userId}:${livestreamId}:${Date.now()}`;
    const connection: ChatConnection = {
      ws,
      userId,
      livestreamId,
      connectedAt: new Date(),
    };

    this.connections.set(connectionId, connection);

    logger.info({ userId, livestreamId }, 'User connected to chat');

    // Send welcome message
    this.sendToConnection(connectionId, {
      type: 'connected',
      data: {
        message: 'Connected to chat',
        livestreamId,
      },
    });

    // Broadcast user joined
    this.broadcast(livestreamId, {
      type: 'user_joined',
      data: {
        userId,
        timestamp: new Date(),
      },
    }, connectionId);

    // Handle messages
    ws.on('message', async (data: Buffer) => {
      await this.handleMessage(connectionId, data);
    });

    // Handle disconnect
    ws.on('close', () => {
      this.handleDisconnect(connectionId);
    });

    // Handle errors
    ws.on('error', error => {
      logger.error({ error, userId, livestreamId }, 'WebSocket connection error');
    });
  }

  /**
   * Handle incoming message
   */
  private async handleMessage(connectionId: string, data: Buffer): Promise<void> {
    const connection = this.connections.get(connectionId);
    if (!connection) return;

    try {
      const payload = JSON.parse(data.toString());
      const { type, data: messageData } = payload;

      // Check rate limit
      const rateLimitResult = await this.rateLimiter.checkLimit({
        context: 'livestream:chat',
        identifier: connection.userId,
        userId: connection.userId,
      });

      if (!rateLimitResult.allowed) {
        this.sendToConnection(connectionId, {
          type: 'error',
          data: {
            message: 'Rate limit exceeded. Slow down!',
            retryAfter: rateLimitResult.retryAfter,
          },
        });
        return;
      }

      // Handle different message types
      switch (type) {
        case 'chat_message':
          await this.handleChatMessage(connection, messageData);
          break;

        case 'delete_message':
          await this.handleDeleteMessage(connection, messageData);
          break;

        case 'timeout_user':
          await this.handleTimeoutUser(connection, messageData);
          break;

        case 'ban_user':
          await this.handleBanUser(connection, messageData);
          break;

        default:
          logger.warn({ type }, 'Unknown message type');
      }
    } catch (error) {
      logger.error({ error, connectionId }, 'Failed to handle message');
      this.sendToConnection(connectionId, {
        type: 'error',
        data: { message: 'Invalid message format' },
      });
    }
  }

  /**
   * Handle chat message
   */
  private async handleChatMessage(
    connection: ChatConnection,
    data: { message: string },
  ): Promise<void> {
    const { message } = data;

    // Validate message
    if (!message || message.trim().length === 0) {
      this.sendToConnection(this.getConnectionId(connection), {
        type: 'error',
        data: { message: 'Message cannot be empty' },
      });
      return;
    }

    if (message.length > 500) {
      this.sendToConnection(this.getConnectionId(connection), {
        type: 'error',
        data: { message: 'Message too long (max 500 characters)' },
      });
      return;
    }

    // Check if user is banned
    const isBanned = await this.isUserBanned(connection.livestreamId, connection.userId);
    if (isBanned) {
      this.sendToConnection(this.getConnectionId(connection), {
        type: 'error',
        data: { message: 'You are banned from this chat' },
      });
      return;
    }

    // Check if user is timed out
    const isTimedOut = await this.isUserTimedOut(connection.livestreamId, connection.userId);
    if (isTimedOut) {
      this.sendToConnection(this.getConnectionId(connection), {
        type: 'error',
        data: { message: 'You are timed out' },
      });
      return;
    }

    // Filter profanity
    const filteredMessage = this.filterProfanity(message);

    // Check if message was heavily censored (indicates spam/abuse)
    if (this.isHeavilyCensored(message, filteredMessage)) {
      logger.warn(
        { userId: connection.userId, message },
        'Message heavily censored, possible abuse',
      );

      // Timeout user for 60 seconds
      await this.timeoutUser(connection.livestreamId, connection.userId, 60);

      this.sendToConnection(this.getConnectionId(connection), {
        type: 'error',
        data: { message: 'Message blocked due to inappropriate content' },
      });
      return;
    }

    // Create chat message
    const chatMessage: ChatMessage = {
      id: this.generateMessageId(),
      livestreamId: connection.livestreamId,
      userId: connection.userId,
      username: await this.getUsername(connection.userId),
      message: filteredMessage,
      timestamp: new Date(),
      isModerator: await this.isModerator(connection.livestreamId, connection.userId),
    };

    // Store message in cache (last 100 messages)
    await this.storeMessage(chatMessage);

    // Broadcast to all users in livestream
    this.broadcast(connection.livestreamId, {
      type: 'chat_message',
      data: chatMessage,
    });

    logger.debug({ userId: connection.userId, livestreamId: connection.livestreamId }, 'Chat message sent');
  }

  /**
   * Handle delete message (moderator action)
   */
  private async handleDeleteMessage(
    connection: ChatConnection,
    data: { messageId: string },
  ): Promise<void> {
    // Check if user is moderator
    const isMod = await this.isModerator(connection.livestreamId, connection.userId);
    if (!isMod) {
      this.sendToConnection(this.getConnectionId(connection), {
        type: 'error',
        data: { message: 'Only moderators can delete messages' },
      });
      return;
    }

    // Delete message from cache
    await this.deleteMessage(connection.livestreamId, data.messageId);

    // Broadcast deletion
    this.broadcast(connection.livestreamId, {
      type: 'message_deleted',
      data: { messageId: data.messageId },
    });
  }

  /**
   * Handle timeout user (moderator action)
   */
  private async handleTimeoutUser(
    connection: ChatConnection,
    data: { targetUserId: string; duration: number },
  ): Promise<void> {
    const isMod = await this.isModerator(connection.livestreamId, connection.userId);
    if (!isMod) {
      return;
    }

    await this.timeoutUser(connection.livestreamId, data.targetUserId, data.duration);

    this.broadcast(connection.livestreamId, {
      type: 'user_timed_out',
      data: {
        userId: data.targetUserId,
        duration: data.duration,
      },
    });
  }

  /**
   * Handle ban user (moderator action)
   */
  private async handleBanUser(
    connection: ChatConnection,
    data: { targetUserId: string },
  ): Promise<void> {
    const isMod = await this.isModerator(connection.livestreamId, connection.userId);
    if (!isMod) {
      return;
    }

    await this.banUser(connection.livestreamId, data.targetUserId);

    // Disconnect banned user
    this.disconnectUser(connection.livestreamId, data.targetUserId);

    this.broadcast(connection.livestreamId, {
      type: 'user_banned',
      data: { userId: data.targetUserId },
    });
  }

  /**
   * Handle disconnect
   */
  private handleDisconnect(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (!connection) return;

    logger.info({ userId: connection.userId, livestreamId: connection.livestreamId }, 'User disconnected from chat');

    // Broadcast user left
    this.broadcast(
      connection.livestreamId,
      {
        type: 'user_left',
        data: {
          userId: connection.userId,
          timestamp: new Date(),
        },
      },
      connectionId,
    );

    this.connections.delete(connectionId);
  }

  /**
   * Broadcast message to all connections in livestream
   */
  private broadcast(
    livestreamId: string,
    message: { type: string; data: any },
    excludeConnectionId?: string,
  ): void {
    const payload = JSON.stringify(message);

    for (const [connId, connection] of this.connections.entries()) {
      if (connection.livestreamId === livestreamId && connId !== excludeConnectionId) {
        if (connection.ws.readyState === WebSocket.OPEN) {
          connection.ws.send(payload);
        }
      }
    }
  }

  /**
   * Send message to specific connection
   */
  private sendToConnection(connectionId: string, message: { type: string; data: any }): void {
    const connection = this.connections.get(connectionId);
    if (connection && connection.ws.readyState === WebSocket.OPEN) {
      connection.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Filter profanity from message
   */
  private filterProfanity(message: string): string {
    let filtered = message;

    for (const word of this.profanityList) {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      filtered = filtered.replace(regex, '*'.repeat(word.length));
    }

    return filtered;
  }

  /**
   * Check if message was heavily censored
   */
  private isHeavilyCensored(original: string, filtered: string): boolean {
    const asteriskCount = (filtered.match(/\*/g) || []).length;
    const censoredRatio = asteriskCount / original.length;
    return censoredRatio > 0.3; // More than 30% censored
  }

  /**
   * Verify auth token
   */
  private verifyToken(token: string, userId: string): boolean {
    // In production, verify JWT token
    // For now, simple check
    return token.length > 0 && userId.length > 0;
  }

  /**
   * Get username from cache or database
   */
  private async getUsername(userId: string): Promise<string> {
    // In production, fetch from user service
    return `User_${userId.slice(0, 8)}`;
  }

  /**
   * Check if user is moderator
   */
  private async isModerator(livestreamId: string, userId: string): Promise<boolean> {
    const key = `livestream:${livestreamId}:moderators`;
    const moderators = (await this.cache.get<string[]>(key)) || [];
    return moderators.includes(userId);
  }

  /**
   * Check if user is banned
   */
  private async isUserBanned(livestreamId: string, userId: string): Promise<boolean> {
    const key = `livestream:${livestreamId}:banned:${userId}`;
    return (await this.cache.exists(key)) === 1;
  }

  /**
   * Check if user is timed out
   */
  private async isUserTimedOut(livestreamId: string, userId: string): Promise<boolean> {
    const key = `livestream:${livestreamId}:timeout:${userId}`;
    return (await this.cache.exists(key)) === 1;
  }

  /**
   * Timeout user
   */
  private async timeoutUser(
    livestreamId: string,
    userId: string,
    durationSeconds: number,
  ): Promise<void> {
    const key = `livestream:${livestreamId}:timeout:${userId}`;
    await this.cache.set(key, '1', durationSeconds);
  }

  /**
   * Ban user
   */
  private async banUser(livestreamId: string, userId: string): Promise<void> {
    const key = `livestream:${livestreamId}:banned:${userId}`;
    await this.cache.set(key, '1', 0); // No expiration
  }

  /**
   * Store message in cache
   */
  private async storeMessage(message: ChatMessage): Promise<void> {
    const key = `livestream:${message.livestreamId}:messages`;
    const messages = (await this.cache.get<ChatMessage[]>(key)) || [];
    
    messages.push(message);
    
    // Keep only last 100 messages
    if (messages.length > 100) {
      messages.shift();
    }
    
    await this.cache.set(key, messages, 3600); // 1 hour TTL
  }

  /**
   * Delete message
   */
  private async deleteMessage(livestreamId: string, messageId: string): Promise<void> {
    const key = `livestream:${livestreamId}:messages`;
    const messages = (await this.cache.get<ChatMessage[]>(key)) || [];
    
    const message = messages.find(m => m.id === messageId);
    if (message) {
      message.isDeleted = true;
      await this.cache.set(key, messages, 3600);
    }
  }

  /**
   * Disconnect user from livestream
   */
  private disconnectUser(livestreamId: string, userId: string): void {
    for (const [connId, connection] of this.connections.entries()) {
      if (connection.livestreamId === livestreamId && connection.userId === userId) {
        connection.ws.close(4003, 'Banned from chat');
        this.connections.delete(connId);
      }
    }
  }

  /**
   * Generate message ID
   */
  private generateMessageId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  /**
   * Get connection ID
   */
  private getConnectionId(connection: ChatConnection): string {
    for (const [connId, conn] of this.connections.entries()) {
      if (conn === connection) {
        return connId;
      }
    }
    return '';
  }

  /**
   * Shutdown server
   */
  shutdown(): void {
    logger.info('Shutting down chat WebSocket server');

    // Close all connections
    for (const connection of this.connections.values()) {
      connection.ws.close(1000, 'Server shutting down');
    }

    this.connections.clear();
    this.wss.close();
  }
}
