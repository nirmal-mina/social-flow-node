/**
 * Send Notification Use Case
 * Orchestrates multi-channel notification delivery
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import type {
  Notification,
  NotificationType,
  NotificationPriority,
  NotificationChannel,
  NotificationMetadata,
  NotificationPreferences,
} from '@domain/entities/notification.js';
import { PushNotificationService } from '@infrastructure/messaging/push-notification-service.js';
import { EmailNotificationService } from '@infrastructure/messaging/email-notification-service.js';
import { SMSNotificationService } from '@infrastructure/messaging/sms-notification-service.js';

export interface SendNotificationRequest {
  userId: string;
  type: NotificationType;
  priority?: NotificationPriority;
  title: string;
  body: string;
  metadata?: NotificationMetadata;
  channels?: NotificationChannel[];
}

export interface SendNotificationResponse {
  notificationId: string;
  deliveredChannels: NotificationChannel[];
  failedChannels: NotificationChannel[];
}

/**
 * Send Notification Use Case
 * Multi-channel notification orchestration
 */
export class SendNotificationUseCase {
  constructor(
    private readonly pushService: PushNotificationService,
    private readonly emailService: EmailNotificationService,
    private readonly smsService: SMSNotificationService,
    private readonly cache: CacheService,
  ) {}

  async execute(request: SendNotificationRequest): Promise<SendNotificationResponse> {
    const {
      userId,
      type,
      priority = 'normal',
      title,
      body,
      metadata = {},
      channels,
    } = request;

    logger.info({ userId, type, priority }, 'Sending notification');

    try {
      // Get user preferences
      const preferences = await this.getUserPreferences(userId);

      // Determine channels to use
      const targetChannels = channels || this.determineChannels(type, priority, preferences);

      // Check quiet hours
      if (this.isQuietHours(preferences)) {
        logger.info({ userId }, 'Notification deferred due to quiet hours');
        // Store for later delivery
        await this.deferNotification(request);
        return {
          notificationId: this.generateId(),
          deliveredChannels: [],
          failedChannels: [],
        };
      }

      // Check frequency limits
      if (!(await this.checkFrequencyLimit(userId, preferences))) {
        logger.warn({ userId }, 'Notification dropped due to frequency limit');
        return {
          notificationId: this.generateId(),
          deliveredChannels: [],
          failedChannels: [],
        };
      }

      // Create notification record
      const notification: Notification = {
        id: this.generateId(),
        userId,
        type,
        priority,
        title,
        body,
        metadata,
        deliveries: [],
        createdAt: new Date(),
      };

      // Send to each channel
      const deliveredChannels: NotificationChannel[] = [];
      const failedChannels: NotificationChannel[] = [];

      await Promise.allSettled(
        targetChannels.map(async channel => {
          try {
            if (this.shouldSendToChannel(channel, type, preferences)) {
              await this.sendToChannel(channel, notification, preferences);
              deliveredChannels.push(channel);
              
              notification.deliveries.push({
                channel,
                status: 'sent',
                sentAt: new Date(),
              });
            }
          } catch (error) {
            logger.error({ error, channel, userId }, 'Failed to send to channel');
            failedChannels.push(channel);
            
            notification.deliveries.push({
              channel,
              status: 'failed',
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        })
      );

      // Store notification
      await this.storeNotification(notification);

      // Track metrics
      await this.trackNotificationSent(userId);

      logger.info({
        notificationId: notification.id,
        userId,
        type,
        deliveredChannels,
        failedChannels,
      }, 'Notification sent');

      return {
        notificationId: notification.id,
        deliveredChannels,
        failedChannels,
      };
    } catch (error) {
      logger.error({ error, userId, type }, 'Failed to send notification');
      throw error;
    }
  }

  /**
   * Send to specific channel
   */
  private async sendToChannel(
    channel: NotificationChannel,
    notification: Notification,
    preferences: NotificationPreferences
  ): Promise<void> {
    switch (channel) {
      case 'push':
        await this.sendPushNotification(notification);
        break;
      case 'email':
        await this.sendEmailNotification(notification);
        break;
      case 'sms':
        await this.sendSMSNotification(notification);
        break;
      case 'in_app':
        await this.sendInAppNotification(notification);
        break;
    }
  }

  /**
   * Send push notification
   */
  private async sendPushNotification(notification: Notification): Promise<void> {
    const badge = await this.pushService.incrementBadgeCount(notification.userId);

    await this.pushService.send({
      userId: notification.userId,
      title: notification.title,
      body: notification.body,
      data: {
        notificationId: notification.id,
        type: notification.type,
        ...this.serializeMetadata(notification.metadata),
      },
      badge,
    });
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(notification: Notification): Promise<void> {
    // Get user email
    const userEmail = await this.getUserEmail(notification.userId);
    
    if (!userEmail) {
      throw new Error('User email not found');
    }

    // Try to use template if available
    const templateName = notification.type;
    const template = this.emailService.getTemplate(templateName);

    if (template) {
      // Use templated email
      const variables = this.buildTemplateVariables(notification);
      await this.emailService.sendTemplated(templateName, [userEmail], variables);
    } else {
      // Send plain email
      await this.emailService.send({
        to: [userEmail],
        subject: notification.title,
        htmlBody: this.buildHTMLEmail(notification),
        textBody: notification.body,
      });
    }
  }

  /**
   * Send SMS notification
   */
  private async sendSMSNotification(notification: Notification): Promise<void> {
    // Only send SMS for high priority notifications
    if (notification.priority !== 'high' && notification.priority !== 'urgent') {
      return;
    }

    // Get user phone number
    const phoneNumber = await this.getUserPhoneNumber(notification.userId);
    
    if (!phoneNumber) {
      throw new Error('User phone number not found');
    }

    // Truncate message for SMS (160 chars)
    const message = `${notification.title}\n${notification.body}`.slice(0, 160);

    await this.smsService.send({
      phoneNumber,
      message,
      userId: notification.userId,
    });
  }

  /**
   * Send in-app notification
   */
  private async sendInAppNotification(notification: Notification): Promise<void> {
    // Store in cache for real-time retrieval
    const key = `in_app_notifications:${notification.userId}`;
    const notifications = await this.cache.get<Notification[]>(key) || [];
    
    notifications.unshift(notification);
    
    // Keep last 100 notifications
    const trimmed = notifications.slice(0, 100);
    
    await this.cache.set(key, trimmed, 86400 * 30); // 30 days

    // TODO: Send via WebSocket for real-time delivery
  }

  /**
   * Determine which channels to use
   */
  private determineChannels(
    type: NotificationType,
    priority: NotificationPriority,
    preferences: NotificationPreferences
  ): NotificationChannel[] {
    const channels: NotificationChannel[] = ['in_app']; // Always send in-app

    // Add push for most notifications
    if (priority === 'normal' || priority === 'high' || priority === 'urgent') {
      channels.push('push');
    }

    // Add email for important notifications
    const emailTypes: NotificationType[] = [
      'follow.created',
      'post.mentioned',
      'livestream.started',
      'video.published',
      'subscription.expired',
    ];
    
    if (emailTypes.includes(type) || priority === 'high' || priority === 'urgent') {
      channels.push('email');
    }

    // Add SMS only for urgent notifications
    if (priority === 'urgent') {
      channels.push('sms');
    }

    return channels;
  }

  /**
   * Check if should send to channel
   */
  private shouldSendToChannel(
    channel: NotificationChannel,
    type: NotificationType,
    preferences: NotificationPreferences
  ): boolean {
    const channelPrefs = preferences.channels[channel];
    
    if (!channelPrefs.enabled) {
      return false;
    }

    // Check type-specific preference
    const typeEnabled = channelPrefs.types[type];
    if (typeEnabled === false) {
      return false;
    }

    return true;
  }

  /**
   * Check if quiet hours are active
   */
  private isQuietHours(preferences: NotificationPreferences): boolean {
    if (!preferences.quietHours?.enabled) {
      return false;
    }

    const { start, end, timezone } = preferences.quietHours;
    const now = new Date();
    
    // Simple time check (could be improved with timezone library)
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentTime = currentHour * 60 + currentMinute;

    const [startHour, startMinute] = start.split(':').map(Number);
    const startTime = startHour * 60 + startMinute;

    const [endHour, endMinute] = end.split(':').map(Number);
    const endTime = endHour * 60 + endMinute;

    if (startTime < endTime) {
      return currentTime >= startTime && currentTime < endTime;
    } else {
      // Crosses midnight
      return currentTime >= startTime || currentTime < endTime;
    }
  }

  /**
   * Check frequency limit
   */
  private async checkFrequencyLimit(
    userId: string,
    preferences: NotificationPreferences
  ): Promise<boolean> {
    if (!preferences.frequency) {
      return true;
    }

    const { maxPerHour, maxPerDay } = preferences.frequency;

    // Check hourly limit
    const hourCount = await this.getNotificationCount(userId, 'hour');
    if (hourCount >= maxPerHour) {
      return false;
    }

    // Check daily limit
    const dayCount = await this.getNotificationCount(userId, 'day');
    if (dayCount >= maxPerDay) {
      return false;
    }

    return true;
  }

  /**
   * Get notification count for time period
   */
  private async getNotificationCount(userId: string, period: 'hour' | 'day'): Promise<number> {
    const key = `notification_count:${userId}:${period}:${this.getPeriodKey(period)}`;
    const count = await this.cache.get<number>(key);
    return count || 0;
  }

  /**
   * Track notification sent
   */
  private async trackNotificationSent(userId: string): Promise<void> {
    // Increment hour count
    const hourKey = `notification_count:${userId}:hour:${this.getPeriodKey('hour')}`;
    const hourCount = await this.getNotificationCount(userId, 'hour');
    await this.cache.set(hourKey, hourCount + 1, 3600); // 1 hour TTL

    // Increment day count
    const dayKey = `notification_count:${userId}:day:${this.getPeriodKey('day')}`;
    const dayCount = await this.getNotificationCount(userId, 'day');
    await this.cache.set(dayKey, dayCount + 1, 86400); // 24 hour TTL
  }

  /**
   * Get period key
   */
  private getPeriodKey(period: 'hour' | 'day'): string {
    const now = new Date();
    
    if (period === 'hour') {
      return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${now.getHours()}`;
    } else {
      return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    }
  }

  /**
   * Store notification
   */
  private async storeNotification(notification: Notification): Promise<void> {
    const key = `notification:${notification.id}`;
    await this.cache.set(key, notification, 86400 * 30); // 30 days
  }

  /**
   * Defer notification for later
   */
  private async deferNotification(request: SendNotificationRequest): Promise<void> {
    const key = `deferred_notifications:${request.userId}`;
    const deferred = await this.cache.get<SendNotificationRequest[]>(key) || [];
    
    deferred.push(request);
    await this.cache.set(key, deferred, 86400); // 24 hours
  }

  /**
   * Get user preferences
   */
  private async getUserPreferences(userId: string): Promise<NotificationPreferences> {
    const key = `notification_preferences:${userId}`;
    const cached = await this.cache.get<NotificationPreferences>(key);
    
    if (cached) {
      return cached;
    }

    // Default preferences
    return this.getDefaultPreferences(userId);
  }

  /**
   * Get default preferences
   */
  private getDefaultPreferences(userId: string): NotificationPreferences {
    return {
      userId,
      channels: {
        push: {
          enabled: true,
          types: {},
        },
        email: {
          enabled: true,
          types: {},
        },
        sms: {
          enabled: false, // Opt-in
          types: {},
        },
        in_app: {
          enabled: true,
          types: {},
        },
      },
      quietHours: {
        enabled: false,
        start: '22:00',
        end: '08:00',
        timezone: 'UTC',
      },
      frequency: {
        maxPerHour: 10,
        maxPerDay: 50,
      },
      updatedAt: new Date(),
    };
  }

  /**
   * Helper methods (stubs - would be implemented with actual data sources)
   */

  private async getUserEmail(userId: string): Promise<string | null> {
    // TODO: Fetch from user repository
    return null;
  }

  private async getUserPhoneNumber(userId: string): Promise<string | null> {
    // TODO: Fetch from user repository
    return null;
  }

  private buildTemplateVariables(notification: Notification): Record<string, string> {
    return {
      userName: 'User',
      actorName: notification.metadata.actorName || 'Someone',
      actorHandle: notification.metadata.actorHandle || 'user',
      postContent: notification.metadata.postContent || '',
      postUrl: notification.metadata.postUrl || '',
      preferencesUrl: 'https://socialflow.com/settings/notifications',
      unsubscribeUrl: 'https://socialflow.com/unsubscribe',
      ...notification.metadata,
    };
  }

  private buildHTMLEmail(notification: Notification): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif;">
          <h2>${notification.title}</h2>
          <p>${notification.body}</p>
        </body>
      </html>
    `;
  }

  private serializeMetadata(metadata: NotificationMetadata): Record<string, string> {
    const serialized: Record<string, string> = {};
    
    for (const [key, value] of Object.entries(metadata)) {
      serialized[key] = String(value);
    }
    
    return serialized;
  }

  private generateId(): string {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
