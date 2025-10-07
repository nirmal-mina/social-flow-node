/**
 * DynamoDB Repository Implementations for Extended Entities
 * Implements single-table design patterns from DATA_MODEL.md
 */

import {
  DynamoDBClient,
  PutItemCommand,
  GetItemCommand,
  UpdateItemCommand,
  DeleteItemCommand,
  QueryCommand,
  BatchWriteItemCommand,
  type AttributeValue,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';

import { config } from '@config/index.js';
import type {
  Session,
  FollowRequest,
  Playlist,
  WatchHistoryEntry,
  BillingEvent,
  AbuseReport,
  RecommendationSnapshot,
  APIKey,
  Device,
  ModerationFlag,
  ContentTombstone,
  SubscriptionPlan,
  SessionStatus,
  FollowRequestStatus,
  AbuseReportStatus,
  ModerationFlagSeverity,
  DevicePlatform,
  BillingEventType,
  SubscriptionTier,
} from '@domain/entities/extended.js';
import type {
  SessionRepository,
  FollowRequestRepository,
  PlaylistRepository,
  WatchHistoryRepository,
  BillingEventRepository,
  AbuseReportRepository,
  RecommendationSnapshotRepository,
  APIKeyRepository,
  DeviceRepository,
  ModerationFlagRepository,
  ContentTombstoneRepository,
  SubscriptionPlanRepository,
} from '@domain/repositories/index.js';
import { logger } from '@observability/logger.js';
import { Identifier, Money } from '@domain/value-objects/index.js';

/**
 * Session Repository - DynamoDB Adapter
 * PK: USER#<userId>, SK: SESSION#<sessionId>
 * GSI1: SESSION#<jti>, SK: USER#<userId> (for jti lookups)
 */
export class DynamoDBSessionRepository implements SessionRepository {
  private readonly client: DynamoDBClient;
  private readonly tableName: string;

  constructor() {
    this.client = new DynamoDBClient({ region: config.region });
    this.tableName = config.dynamodb.tableMain;
  }

  async findById(id: string): Promise<Session | null> {
    try {
      // We need userId to construct PK, so we'll query GSI3 by SessionId
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI3',
          KeyConditionExpression: 'GSI3PK = :sessionKey',
          ExpressionAttributeValues: marshall({
            ':sessionKey': `SESSION#${id}`,
          }),
          Limit: 1,
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToSession(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, sessionId: id }, 'Failed to find session');
      throw error;
    }
  }

  async findByUserId(userId: string, limit = 10): Promise<Session[]> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          ExpressionAttributeValues: marshall({
            ':pk': `USER#${userId}`,
            ':sk': 'SESSION#',
          }),
          Limit: limit,
          ScanIndexForward: false, // Most recent first
        }),
      );

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToSession(unmarshall(item)));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to find sessions by user');
      throw error;
    }
  }

  async findByJti(jti: string): Promise<Session | null> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI1',
          KeyConditionExpression: 'GSI1PK = :jtiKey',
          ExpressionAttributeValues: marshall({
            ':jtiKey': `SESSION#${jti}`,
          }),
          Limit: 1,
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToSession(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, jti }, 'Failed to find session by jti');
      throw error;
    }
  }

  async create(session: Session): Promise<void> {
    try {
      const ttl = Math.floor(session.refreshTokenExpiresAt.getTime() / 1000);
      
      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall({
            PK: `USER#${session.userId}`,
            SK: `SESSION#${session.id}`,
            EntityType: 'SESSION',
            GSI1PK: `SESSION#${session.jti}`,
            GSI1SK: `USER#${session.userId}`,
            GSI3PK: `SESSION#${session.id}`,
            GSI3SK: session.createdAt.toISOString(),
            ...session,
            ttl,
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, sessionId: session.id }, 'Failed to create session');
      throw error;
    }
  }

  async updateLastSeen(id: string): Promise<void> {
    try {
      const session = await this.findById(id);
      if (!session) return;

      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${session.userId}`,
            SK: `SESSION#${id}`,
          }),
          UpdateExpression: 'SET lastSeenAt = :now',
          ExpressionAttributeValues: marshall({
            ':now': new Date().toISOString(),
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, sessionId: id }, 'Failed to update last seen');
      throw error;
    }
  }

  async revoke(id: string): Promise<void> {
    try {
      const session = await this.findById(id);
      if (!session) return;

      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${session.userId}`,
            SK: `SESSION#${id}`,
          }),
          UpdateExpression: 'SET #status = :status, revokedAt = :now',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: marshall({
            ':status': 'REVOKED',
            ':now': new Date().toISOString(),
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, sessionId: id }, 'Failed to revoke session');
      throw error;
    }
  }

  async revokeAll(userId: string): Promise<void> {
    try {
      const sessions = await this.findByUserId(userId, 100);
      
      if (sessions.length === 0) return;

      const deleteRequests = sessions.map(session => ({
        DeleteRequest: {
          Key: marshall({
            PK: `USER#${userId}`,
            SK: `SESSION#${session.id}`,
          }),
        },
      }));

      // Batch delete in chunks of 25
      for (let i = 0; i < deleteRequests.length; i += 25) {
        const batch = deleteRequests.slice(i, i + 25);
        await this.client.send(
          new BatchWriteItemCommand({
            RequestItems: {
              [this.tableName]: batch,
            },
          }),
        );
      }
    } catch (error) {
      logger.error({ error, userId }, 'Failed to revoke all sessions');
      throw error;
    }
  }

  async cleanupExpired(): Promise<number> {
    // TTL handles automatic deletion
    // This method is for manual cleanup if needed
    logger.info('Session cleanup handled by DynamoDB TTL');
    return 0;
  }

  private itemToSession(item: Record<string, unknown>): Session {
    return {
      id: item['id'] as string,
      userId: item['userId'] as string,
      jti: item['jti'] as string,
      accessToken: item['accessToken'] as string,
      refreshToken: item['refreshToken'] as string,
      deviceFingerprint: item['deviceFingerprint'] as string,
      ipAddress: item['ipAddress'] as string,
      userAgent: item['userAgent'] as string,
      status: item['status'] as SessionStatus,
      accessTokenExpiresAt: new Date(item['accessTokenExpiresAt'] as string),
      refreshTokenExpiresAt: new Date(item['refreshTokenExpiresAt'] as string),
      createdAt: new Date(item['createdAt'] as string),
      lastSeenAt: item['lastSeenAt'] ? new Date(item['lastSeenAt'] as string) : new Date(item['createdAt'] as string),
      revokedAt: item['revokedAt'] ? new Date(item['revokedAt'] as string) : undefined,
    };
  }
}

/**
 * Follow Request Repository - DynamoDB Adapter
 * PK: USER#<followingId>, SK: FOLLOWREQ#<followerId>#<timestamp>
 * GSI1: USER#<followerId>, SK: FOLLOWREQ#<followingId> (reverse lookup)
 */
export class DynamoDBFollowRequestRepository implements FollowRequestRepository {
  private readonly client: DynamoDBClient;
  private readonly tableName: string;

  constructor() {
    this.client = new DynamoDBClient({ region: config.region });
    this.tableName = config.dynamodb.tableMain;
  }

  async findById(id: string): Promise<FollowRequest | null> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI3',
          KeyConditionExpression: 'GSI3PK = :id',
          ExpressionAttributeValues: marshall({
            ':id': `FOLLOWREQ#${id}`,
          }),
          Limit: 1,
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToFollowRequest(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, id }, 'Failed to find follow request');
      throw error;
    }
  }

  async findPendingForUser(userId: string, cursor?: string, limit = 20): Promise<FollowRequest[]> {
    try {
      const params: Record<string, unknown> = {
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        FilterExpression: '#status = :status',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: marshall({
          ':pk': `USER#${userId}`,
          ':sk': 'FOLLOWREQ#',
          ':status': 'PENDING',
        }),
        Limit: limit,
        ScanIndexForward: false,
      };

      if (cursor) {
        params['ExclusiveStartKey'] = JSON.parse(Buffer.from(cursor, 'base64').toString());
      }

      const result = await this.client.send(new QueryCommand(params));

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToFollowRequest(unmarshall(item)));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to find pending follow requests');
      throw error;
    }
  }

  async findPendingFromUser(followerId: string): Promise<FollowRequest[]> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI1',
          KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :sk)',
          FilterExpression: '#status = :status',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: marshall({
            ':pk': `USER#${followerId}`,
            ':sk': 'FOLLOWREQ#',
            ':status': 'PENDING',
          }),
        }),
      );

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToFollowRequest(unmarshall(item)));
    } catch (error) {
      logger.error({ error, followerId }, 'Failed to find requests from user');
      throw error;
    }
  }

  async findRequest(followerId: string, followingId: string): Promise<FollowRequest | null> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          ExpressionAttributeValues: marshall({
            ':pk': `USER#${followingId}`,
            ':sk': `FOLLOWREQ#${followerId}#`,
          }),
          Limit: 1,
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToFollowRequest(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, followerId, followingId }, 'Failed to find follow request');
      throw error;
    }
  }

  async create(request: FollowRequest): Promise<void> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall({
            PK: `USER#${request.followingId}`,
            SK: `FOLLOWREQ#${request.followerId}#${request.createdAt.toISOString()}`,
            EntityType: 'FOLLOW_REQUEST',
            GSI1PK: `USER#${request.followerId}`,
            GSI1SK: `FOLLOWREQ#${request.followingId}`,
            GSI3PK: `FOLLOWREQ#${request.id}`,
            GSI3SK: request.createdAt.toISOString(),
            ...request,
          }),
          ConditionExpression: 'attribute_not_exists(PK)',
        }),
      );
    } catch (error) {
      logger.error({ error, requestId: request.id }, 'Failed to create follow request');
      throw error;
    }
  }

  async approve(id: string): Promise<FollowRequest> {
    const request = await this.findById(id);
    if (!request) throw new Error('Follow request not found');

    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${request.followingId}`,
            SK: `FOLLOWREQ#${request.followerId}#${request.createdAt.toISOString()}`,
          }),
          UpdateExpression: 'SET #status = :status, processedAt = :now',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: marshall({
            ':status': 'APPROVED',
            ':now': new Date().toISOString(),
          }),
          ReturnValues: 'ALL_NEW',
        }),
      );

      return { ...request, status: 'APPROVED', processedAt: new Date() };
    } catch (error) {
      logger.error({ error, id }, 'Failed to approve follow request');
      throw error;
    }
  }

  async reject(id: string): Promise<FollowRequest> {
    const request = await this.findById(id);
    if (!request) throw new Error('Follow request not found');

    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${request.followingId}`,
            SK: `FOLLOWREQ#${request.followerId}#${request.createdAt.toISOString()}`,
          }),
          UpdateExpression: 'SET #status = :status, processedAt = :now',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: marshall({
            ':status': 'REJECTED',
            ':now': new Date().toISOString(),
          }),
          ReturnValues: 'ALL_NEW',
        }),
      );

      return { ...request, status: 'REJECTED', processedAt: new Date() };
    } catch (error) {
      logger.error({ error, id }, 'Failed to reject follow request');
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    const request = await this.findById(id);
    if (!request) return;

    try {
      await this.client.send(
        new DeleteItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${request.followingId}`,
            SK: `FOLLOWREQ#${request.followerId}#${request.createdAt.toISOString()}`,
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, id }, 'Failed to delete follow request');
      throw error;
    }
  }

  private itemToFollowRequest(item: Record<string, unknown>): FollowRequest {
    return {
      id: item['id'] as string,
      followerId: item['followerId'] as string,
      followingId: item['followingId'] as string,
      status: item['status'] as FollowRequestStatus,
      createdAt: new Date(item['createdAt'] as string),
      processedAt: item['processedAt'] ? new Date(item['processedAt'] as string) : undefined,
    };
  }
}

/**
 * Playlist Repository - DynamoDB Adapter
 * PK: USER#<userId>, SK: PLAYLIST#<playlistId>
 * GSI1: PLAYLIST#<playlistId>, SK: VIDEO#<videoId> (for containment checks)
 */
export class DynamoDBPlaylistRepository implements PlaylistRepository {
  private readonly client: DynamoDBClient;
  private readonly tableName: string;

  constructor() {
    this.client = new DynamoDBClient({ region: config.region });
    this.tableName = config.dynamodb.tableMain;
  }

  async findById(id: string): Promise<Playlist | null> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI3',
          KeyConditionExpression: 'GSI3PK = :id',
          ExpressionAttributeValues: marshall({
            ':id': `PLAYLIST#${id}`,
          }),
          Limit: 1,
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToPlaylist(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, id }, 'Failed to find playlist');
      throw error;
    }
  }

  async findByUserId(userId: string, cursor?: string, limit = 20): Promise<Playlist[]> {
    try {
      const params: Record<string, unknown> = {
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: marshall({
          ':pk': `USER#${userId}`,
          ':sk': 'PLAYLIST#',
        }),
        Limit: limit,
        ScanIndexForward: false,
      };

      if (cursor) {
        params['ExclusiveStartKey'] = JSON.parse(Buffer.from(cursor, 'base64').toString());
      }

      const result = await this.client.send(new QueryCommand(params));

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToPlaylist(unmarshall(item)));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to find playlists by user');
      throw error;
    }
  }

  async findByVideoId(videoId: string): Promise<Playlist[]> {
    // This requires scanning or maintaining a separate index
    // For now, return empty array - implement when needed
    logger.warn({ videoId }, 'findByVideoId not fully implemented - requires scan');
    return [];
  }

  async create(playlist: Playlist): Promise<void> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall({
            PK: `USER#${playlist.userId}`,
            SK: `PLAYLIST#${playlist.id}`,
            EntityType: 'PLAYLIST',
            GSI3PK: `PLAYLIST#${playlist.id}`,
            GSI3SK: playlist.createdAt.toISOString(),
            ...this.playlistToItem(playlist),
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, playlistId: playlist.id }, 'Failed to create playlist');
      throw error;
    }
  }

  async update(id: string, data: Partial<Playlist>): Promise<Playlist> {
    const playlist = await this.findById(id);
    if (!playlist) throw new Error('Playlist not found');

    const updated = { ...playlist, ...data, updatedAt: new Date() };

    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall({
            PK: `USER#${playlist.userId}`,
            SK: `PLAYLIST#${id}`,
            EntityType: 'PLAYLIST',
            GSI3PK: `PLAYLIST#${id}`,
            GSI3SK: playlist.createdAt.toISOString(),
            ...this.playlistToItem(updated),
          }),
        }),
      );

      return updated;
    } catch (error) {
      logger.error({ error, playlistId: id }, 'Failed to update playlist');
      throw error;
    }
  }

  async addVideo(id: string, videoId: string, position?: number): Promise<Playlist> {
    const playlist = await this.findById(id);
    if (!playlist) throw new Error('Playlist not found');

    const newItem = {
      videoId,
      position: position ?? playlist.items.length,
      addedAt: new Date(),
    };

    const updatedItems = [...playlist.items, newItem];
    const updated = {
      ...playlist,
      items: updatedItems,
      version: playlist.version + 1,
      updatedAt: new Date(),
    };

    return this.update(id, updated);
  }

  async removeVideo(id: string, videoId: string): Promise<Playlist> {
    const playlist = await this.findById(id);
    if (!playlist) throw new Error('Playlist not found');

    const updatedItems = playlist.items.filter(item => item.videoId !== videoId);
    const updated = {
      ...playlist,
      items: updatedItems,
      version: playlist.version + 1,
      updatedAt: new Date(),
    };

    return this.update(id, updated);
  }

  async reorderVideos(id: string, videoIds: string[]): Promise<Playlist> {
    const playlist = await this.findById(id);
    if (!playlist) throw new Error('Playlist not found');

    const updatedItems = videoIds.map((videoId, index) => {
      const existing = playlist.items.find(item => item.videoId === videoId);
      return {
        videoId,
        position: index,
        addedAt: existing?.addedAt ?? new Date(),
      };
    });

    const updated = {
      ...playlist,
      items: updatedItems,
      version: playlist.version + 1,
      updatedAt: new Date(),
    };

    return this.update(id, updated);
  }

  async delete(id: string): Promise<void> {
    const playlist = await this.findById(id);
    if (!playlist) return;

    try {
      await this.client.send(
        new DeleteItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${playlist.userId}`,
            SK: `PLAYLIST#${id}`,
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, playlistId: id }, 'Failed to delete playlist');
      throw error;
    }
  }

  private itemToPlaylist(item: Record<string, unknown>): Playlist {
    return {
      id: item['id'] as string,
      userId: item['userId'] as string,
      title: item['title'] as string,
      description: item['description'] as string | undefined,
      items: (item['items'] as Array<Record<string, unknown>>).map(i => ({
        videoId: i['videoId'] as string,
        position: i['position'] as number,
        addedAt: new Date(i['addedAt'] as string),
      })),
      version: item['version'] as number,
      createdAt: new Date(item['createdAt'] as string),
      updatedAt: new Date(item['updatedAt'] as string),
    };
  }

  private playlistToItem(playlist: Playlist): Record<string, unknown> {
    return {
      id: playlist.id,
      userId: playlist.userId,
      title: playlist.title,
      description: playlist.description,
      items: playlist.items,
      version: playlist.version,
      createdAt: playlist.createdAt.toISOString(),
      updatedAt: playlist.updatedAt.toISOString(),
    };
  }
}

// Export all repositories
export {
  DynamoDBSessionRepository,
  DynamoDBFollowRequestRepository,
  DynamoDBPlaylistRepository,
};
