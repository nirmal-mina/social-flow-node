/**
 * Manage Notification Preferences Use Case
 * Update user notification settings
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import type {
  NotificationPreferences,
  NotificationChannel,
  NotificationType,
} from '@domain/entities/notification.js';

export interface UpdatePreferencesRequest {
  userId: string;
  channels?: {
    [K in NotificationChannel]?: {
      enabled?: boolean;
      types?: {
        [T in NotificationType]?: boolean;
      };
    };
  };
  quietHours?: {
    enabled?: boolean;
    start?: string;
    end?: string;
    timezone?: string;
  };
  frequency?: {
    maxPerHour?: number;
    maxPerDay?: number;
  };
}

/**
 * Manage Notification Preferences Use Case
 */
export class ManageNotificationPreferencesUseCase {
  constructor(private readonly cache: CacheService) {}

  /**
   * Get user preferences
   */
  async getPreferences(userId: string): Promise<NotificationPreferences> {
    logger.info({ userId }, 'Getting notification preferences');

    const key = `notification_preferences:${userId}`;
    const cached = await this.cache.get<NotificationPreferences>(key);

    if (cached) {
      return cached;
    }

    // Return defaults
    return this.getDefaultPreferences(userId);
  }

  /**
   * Update user preferences
   */
  async updatePreferences(request: UpdatePreferencesRequest): Promise<NotificationPreferences> {
    const { userId, channels, quietHours, frequency } = request;

    logger.info({ userId }, 'Updating notification preferences');

    // Get current preferences
    const current = await this.getPreferences(userId);

    // Merge updates
    const updated: NotificationPreferences = {
      ...current,
      updatedAt: new Date(),
    };

    // Update channels
    if (channels) {
      for (const [channel, settings] of Object.entries(channels)) {
        const ch = channel as NotificationChannel;
        
        if (settings.enabled !== undefined) {
          updated.channels[ch].enabled = settings.enabled;
        }

        if (settings.types) {
          updated.channels[ch].types = {
            ...updated.channels[ch].types,
            ...settings.types,
          };
        }
      }
    }

    // Update quiet hours
    if (quietHours) {
      updated.quietHours = {
        ...updated.quietHours,
        ...quietHours,
      };
    }

    // Update frequency
    if (frequency) {
      updated.frequency = {
        ...updated.frequency,
        ...frequency,
      };
    }

    // Save to cache
    const key = `notification_preferences:${userId}`;
    await this.cache.set(key, updated, 86400 * 365); // 1 year

    logger.info({ userId }, 'Notification preferences updated');

    return updated;
  }

  /**
   * Disable all notifications for user
   */
  async disableAll(userId: string): Promise<void> {
    logger.info({ userId }, 'Disabling all notifications');

    const preferences = await this.getPreferences(userId);

    // Disable all channels
    for (const channel of Object.keys(preferences.channels) as NotificationChannel[]) {
      preferences.channels[channel].enabled = false;
    }

    preferences.updatedAt = new Date();

    const key = `notification_preferences:${userId}`;
    await this.cache.set(key, preferences, 86400 * 365);

    logger.info({ userId }, 'All notifications disabled');
  }

  /**
   * Enable all notifications for user
   */
  async enableAll(userId: string): Promise<void> {
    logger.info({ userId }, 'Enabling all notifications');

    const preferences = await this.getPreferences(userId);

    // Enable push, email, in-app (but not SMS - requires opt-in)
    preferences.channels.push.enabled = true;
    preferences.channels.email.enabled = true;
    preferences.channels.in_app.enabled = true;

    preferences.updatedAt = new Date();

    const key = `notification_preferences:${userId}`;
    await this.cache.set(key, preferences, 86400 * 365);

    logger.info({ userId }, 'All notifications enabled');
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
          enabled: false,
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
}
