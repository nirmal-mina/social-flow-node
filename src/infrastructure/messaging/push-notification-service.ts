/**
 * Push Notification Service
 * Sends push notifications via Firebase Cloud Messaging (FCM)
 */

import { SNS } from '@aws-sdk/client-sns';
import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface PushNotificationRequest {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  imageUrl?: string;
  actionUrl?: string;
  badge?: number;
}

export interface DeviceToken {
  userId: string;
  token: string;
  platform: 'ios' | 'android' | 'web';
  createdAt: Date;
  lastUsed: Date;
}

/**
 * Push Notification Service
 * Firebase Cloud Messaging via AWS SNS
 */
export class PushNotificationService {
  private readonly platformApplicationArn: string;

  constructor(
    private readonly sns: SNS,
    private readonly cache: CacheService,
  ) {
    this.platformApplicationArn = process.env.SNS_PLATFORM_APPLICATION_ARN || '';
  }

  /**
   * Send push notification to user
   */
  async send(request: PushNotificationRequest): Promise<void> {
    const { userId, title, body, data, imageUrl, actionUrl, badge } = request;

    logger.info({ userId, title }, 'Sending push notification');

    try {
      // Get device tokens for user
      const tokens = await this.getDeviceTokens(userId);

      if (tokens.length === 0) {
        logger.warn({ userId }, 'No device tokens found for user');
        return;
      }

      // Send to all devices
      await Promise.allSettled(
        tokens.map(token => this.sendToDevice(token, {
          title,
          body,
          data,
          imageUrl,
          actionUrl,
          badge,
        }))
      );

      logger.info({ userId, deviceCount: tokens.length }, 'Push notification sent');
    } catch (error) {
      logger.error({ error, userId }, 'Failed to send push notification');
      throw error;
    }
  }

  /**
   * Send notification to specific device
   */
  private async sendToDevice(
    token: DeviceToken,
    payload: {
      title: string;
      body: string;
      data?: Record<string, string>;
      imageUrl?: string;
      actionUrl?: string;
      badge?: number;
    }
  ): Promise<void> {
    try {
      // Create platform endpoint
      const endpoint = await this.createPlatformEndpoint(token);

      // Build message payload based on platform
      const message = this.buildPlatformMessage(token.platform, payload);

      // Publish to SNS
      await this.sns.publish({
        TargetArn: endpoint.EndpointArn,
        Message: JSON.stringify(message),
        MessageStructure: 'json',
      });

      // Update last used timestamp
      await this.updateTokenLastUsed(token.userId, token.token);

      logger.debug({ token: token.token, platform: token.platform }, 'Notification sent to device');
    } catch (error) {
      logger.error({ error, token: token.token }, 'Failed to send to device');
      
      // Remove invalid token
      if (this.isInvalidTokenError(error)) {
        await this.removeDeviceToken(token.userId, token.token);
      }
    }
  }

  /**
   * Build platform-specific message
   */
  private buildPlatformMessage(
    platform: string,
    payload: {
      title: string;
      body: string;
      data?: Record<string, string>;
      imageUrl?: string;
      actionUrl?: string;
      badge?: number;
    }
  ): any {
    const { title, body, data, imageUrl, actionUrl, badge } = payload;

    if (platform === 'ios') {
      return {
        default: body,
        APNS: JSON.stringify({
          aps: {
            alert: {
              title,
              body,
            },
            badge,
            sound: 'default',
            'mutable-content': 1,
          },
          data: {
            ...data,
            imageUrl,
            actionUrl,
          },
        }),
      };
    } else if (platform === 'android') {
      return {
        default: body,
        GCM: JSON.stringify({
          notification: {
            title,
            body,
            image: imageUrl,
            click_action: actionUrl,
          },
          data: {
            ...data,
            badge: badge?.toString(),
          },
          priority: 'high',
        }),
      };
    } else if (platform === 'web') {
      return {
        default: body,
        GCM: JSON.stringify({
          notification: {
            title,
            body,
            icon: imageUrl,
            click_action: actionUrl,
          },
          data,
        }),
      };
    }

    return { default: body };
  }

  /**
   * Create or get platform endpoint
   */
  private async createPlatformEndpoint(token: DeviceToken): Promise<any> {
    try {
      const response = await this.sns.createPlatformEndpoint({
        PlatformApplicationArn: this.platformApplicationArn,
        Token: token.token,
        CustomUserData: token.userId,
      });

      return response;
    } catch (error: any) {
      // If endpoint already exists, get it
      if (error.code === 'InvalidParameter') {
        const endpointArn = this.extractEndpointArn(error.message);
        return { EndpointArn: endpointArn };
      }
      throw error;
    }
  }

  /**
   * Register device token
   */
  async registerDeviceToken(
    userId: string,
    token: string,
    platform: 'ios' | 'android' | 'web'
  ): Promise<void> {
    logger.info({ userId, platform }, 'Registering device token');

    const deviceToken: DeviceToken = {
      userId,
      token,
      platform,
      createdAt: new Date(),
      lastUsed: new Date(),
    };

    // Store in cache
    const key = `device_tokens:${userId}`;
    const tokens = await this.cache.get<DeviceToken[]>(key) || [];
    
    // Remove duplicates
    const filtered = tokens.filter(t => t.token !== token);
    filtered.push(deviceToken);

    await this.cache.set(key, filtered, 86400 * 30); // 30 days

    logger.info({ userId, platform, tokenCount: filtered.length }, 'Device token registered');
  }

  /**
   * Remove device token
   */
  async removeDeviceToken(userId: string, token: string): Promise<void> {
    logger.info({ userId, token }, 'Removing device token');

    const key = `device_tokens:${userId}`;
    const tokens = await this.cache.get<DeviceToken[]>(key) || [];
    
    const filtered = tokens.filter(t => t.token !== token);
    await this.cache.set(key, filtered, 86400 * 30);

    logger.info({ userId, removedToken: token }, 'Device token removed');
  }

  /**
   * Get device tokens for user
   */
  private async getDeviceTokens(userId: string): Promise<DeviceToken[]> {
    const key = `device_tokens:${userId}`;
    const tokens = await this.cache.get<DeviceToken[]>(key);
    return tokens || [];
  }

  /**
   * Update token last used timestamp
   */
  private async updateTokenLastUsed(userId: string, token: string): Promise<void> {
    const key = `device_tokens:${userId}`;
    const tokens = await this.cache.get<DeviceToken[]>(key) || [];
    
    const updated = tokens.map(t => {
      if (t.token === token) {
        return { ...t, lastUsed: new Date() };
      }
      return t;
    });

    await this.cache.set(key, updated, 86400 * 30);
  }

  /**
   * Extract endpoint ARN from error message
   */
  private extractEndpointArn(message: string): string {
    const match = message.match(/arn:aws:sns:[^:]+:[^:]+:endpoint\/[^\s]+/);
    return match ? match[0] : '';
  }

  /**
   * Check if error is invalid token error
   */
  private isInvalidTokenError(error: any): boolean {
    const invalidCodes = ['EndpointDisabled', 'InvalidParameter', 'NotFound'];
    return invalidCodes.includes(error.code);
  }

  /**
   * Get badge count for user
   */
  async getBadgeCount(userId: string): Promise<number> {
    const key = `badge_count:${userId}`;
    const count = await this.cache.get<number>(key);
    return count || 0;
  }

  /**
   * Increment badge count
   */
  async incrementBadgeCount(userId: string): Promise<number> {
    const key = `badge_count:${userId}`;
    const current = await this.getBadgeCount(userId);
    const newCount = current + 1;
    await this.cache.set(key, newCount, 86400 * 7); // 7 days
    return newCount;
  }

  /**
   * Reset badge count
   */
  async resetBadgeCount(userId: string): Promise<void> {
    const key = `badge_count:${userId}`;
    await this.cache.set(key, 0, 86400 * 7);
  }
}
