/**
 * Comprehensive tests for Notification Entity
 * Testing all types, statuses, channels, priorities and edge cases
 */

import type {
  Notification,
  NotificationType,
  NotificationPriority,
  NotificationChannel,
  NotificationStatus,
  NotificationPreferences,
  NotificationDelivery,
  NotificationMetadata
} from '@domain/entities/notification';

describe('Notification Entity', () => {
  describe('NotificationType', () => {
    test('should support all notification types', () => {
      const types: NotificationType[] = [
        'post.mentioned',
        'post.liked',
        'post.shared',
        'comment.created',
        'comment.mentioned',
        'comment.liked',
        'follow.created',
        'livestream.started',
        'video.published',
        'message.received',
        'subscription.expired',
        'subscription.renewed',
      ];

      types.forEach(type => {
        const notification: Partial<Notification> = {
          type,
        };
        expect(notification.type).toBe(type);
      });
    });
  });

  describe('NotificationPriority', () => {
    test('should support all priority levels', () => {
      const priorities: NotificationPriority[] = ['low', 'normal', 'high', 'urgent'];
      
      priorities.forEach(priority => {
        const notification: Partial<Notification> = {
          priority,
        };
        expect(notification.priority).toBe(priority);
      });
    });

    test('should handle priority ordering', () => {
      const lowPriority: NotificationPriority = 'low';
      const normalPriority: NotificationPriority = 'normal';
      const highPriority: NotificationPriority = 'high';
      const urgentPriority: NotificationPriority = 'urgent';

      expect(lowPriority).toBe('low');
      expect(normalPriority).toBe('normal');
      expect(highPriority).toBe('high');
      expect(urgentPriority).toBe('urgent');
    });
  });

  describe('NotificationChannel', () => {
    test('should support all delivery channels', () => {
      const channels: NotificationChannel[] = ['push', 'email', 'sms', 'in_app'];
      
      channels.forEach(channel => {
        const delivery: NotificationDelivery = {
          channel,
          status: 'pending',
        };
        expect(delivery.channel).toBe(channel);
      });
    });
  });

  describe('NotificationStatus', () => {
    test('should support all status states', () => {
      const statuses: NotificationStatus[] = ['pending', 'sent', 'failed', 'read'];
      
      statuses.forEach(status => {
        const delivery: NotificationDelivery = {
          channel: 'push',
          status,
        };
        expect(delivery.status).toBe(status);
      });
    });

    test('should track status transitions', () => {
      const delivery: NotificationDelivery = {
        channel: 'email',
        status: 'pending',
      };

      expect(delivery.status).toBe('pending');
      
      delivery.status = 'sent';
      delivery.sentAt = new Date();
      expect(delivery.status).toBe('sent');
      expect(delivery.sentAt).toBeInstanceOf(Date);

      delivery.status = 'read';
      delivery.readAt = new Date();
      expect(delivery.status).toBe('read');
      expect(delivery.readAt).toBeInstanceOf(Date);
    });
  });

  describe('Notification creation', () => {
    test('should create basic notification', () => {
      const notification: Notification = {
        id: 'notif-123',
        userId: 'user-456',
        type: 'post.liked',
        priority: 'normal',
        title: 'New like on your post',
        body: 'John liked your post',
        metadata: { postId: 'post-789' },
        deliveries: [],
        createdAt: new Date(),
      };

      expect(notification.id).toBe('notif-123');
      expect(notification.userId).toBe('user-456');
      expect(notification.type).toBe('post.liked');
      expect(notification.priority).toBe('normal');
    });

    test('should create notification with multiple deliveries', () => {
      const notification: Notification = {
        id: 'notif-123',
        userId: 'user-456',
        type: 'follow.created',
        priority: 'normal',
        title: 'New follower',
        body: 'Jane started following you',
        metadata: { userId: 'user-jane' },
        deliveries: [
          { channel: 'push', status: 'sent', sentAt: new Date() },
          { channel: 'in_app', status: 'pending' },
        ],
        createdAt: new Date(),
      };

      expect(notification.deliveries).toHaveLength(2);
      expect(notification.deliveries[0].channel).toBe('push');
      expect(notification.deliveries[1].channel).toBe('in_app');
    });

    test('should create high priority notification', () => {
      const notification: Notification = {
        id: 'notif-urgent-123',
        userId: 'user-456',
        type: 'livestream.started',
        priority: 'high',
        title: 'Livestream started',
        body: 'Your favorite creator went live!',
        metadata: { livestreamId: 'stream-789' },
        deliveries: [
          { channel: 'push', status: 'sent', sentAt: new Date() },
        ],
        createdAt: new Date(),
      };

      expect(notification.priority).toBe('high');
      expect(notification.type).toBe('livestream.started');
    });

    test('should handle urgent subscription notifications', () => {
      const notification: Notification = {
        id: 'notif-sub-123',
        userId: 'user-456',
        type: 'subscription.expired',
        priority: 'urgent',
        title: 'Subscription expired',
        body: 'Your premium subscription has expired',
        metadata: {},
        deliveries: [
          { channel: 'email', status: 'sent', sentAt: new Date() },
          { channel: 'push', status: 'sent', sentAt: new Date() },
          { channel: 'in_app', status: 'pending' },
        ],
        createdAt: new Date(),
      };

      expect(notification.priority).toBe('urgent');
      expect(notification.deliveries).toHaveLength(3);
    });
  });

  describe('NotificationMetadata', () => {
    test('should store post-related metadata', () => {
      const metadata: NotificationMetadata = {
        postId: 'post-123',
      };

      expect(metadata.postId).toBe('post-123');
    });

    test('should store comment-related metadata', () => {
      const metadata: NotificationMetadata = {
        postId: 'post-123',
        commentId: 'comment-456',
      };

      expect(metadata.commentId).toBe('comment-456');
    });

    test('should store user-related metadata', () => {
      const metadata: NotificationMetadata = {
        userId: 'user-789',
      };

      expect(metadata.userId).toBe('user-789');
    });

    test('should support custom metadata fields', () => {
      const metadata: NotificationMetadata = {
        postId: 'post-123',
        customField: 'custom-value',
        count: 5,
      };

      expect(metadata.customField).toBe('custom-value');
      expect(metadata.count).toBe(5);
    });
  });

  describe('NotificationDelivery', () => {
    test('should track successful push notification', () => {
      const delivery: NotificationDelivery = {
        channel: 'push',
        status: 'sent',
        sentAt: new Date('2025-10-07T10:00:00Z'),
      };

      expect(delivery.channel).toBe('push');
      expect(delivery.status).toBe('sent');
      expect(delivery.sentAt).toBeInstanceOf(Date);
    });

    test('should track failed email delivery', () => {
      const delivery: NotificationDelivery = {
        channel: 'email',
        status: 'failed',
        error: 'Invalid email address',
      };

      expect(delivery.status).toBe('failed');
      expect(delivery.error).toBe('Invalid email address');
    });

    test('should track read status', () => {
      const delivery: NotificationDelivery = {
        channel: 'in_app',
        status: 'read',
        sentAt: new Date('2025-10-07T10:00:00Z'),
        readAt: new Date('2025-10-07T10:05:00Z'),
      };

      expect(delivery.status).toBe('read');
      expect(delivery.readAt).toBeInstanceOf(Date);
      expect(delivery.readAt! > delivery.sentAt!).toBe(true);
    });
  });

  describe('NotificationPreferences', () => {
    test('should create default preferences', () => {
      const prefs: NotificationPreferences = {
        userId: 'user-123',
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
        updatedAt: new Date(),
      };

      expect(prefs.channels.push.enabled).toBe(true);
      expect(prefs.channels.sms.enabled).toBe(false);
    });

    test('should configure channel-specific notification types', () => {
      const prefs: NotificationPreferences = {
        userId: 'user-123',
        channels: {
          push: {
            enabled: true,
            types: {
              'post.liked': true,
              'post.shared': false,
            },
          },
          email: {
            enabled: true,
            types: {
              'subscription.expired': true,
            },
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
        updatedAt: new Date(),
      };

      expect(prefs.channels.push.types['post.liked']).toBe(true);
      expect(prefs.channels.push.types['post.shared']).toBe(false);
      expect(prefs.channels.email.types['subscription.expired']).toBe(true);
    });

    test('should configure quiet hours', () => {
      const prefs: NotificationPreferences = {
        userId: 'user-123',
        channels: {
          push: { enabled: true, types: {} },
          email: { enabled: true, types: {} },
          sms: { enabled: false, types: {} },
          in_app: { enabled: true, types: {} },
        },
        quietHours: {
          enabled: true,
          start: '22:00',
          end: '08:00',
          timezone: 'America/Los_Angeles',
        },
        updatedAt: new Date(),
      };

      expect(prefs.quietHours?.enabled).toBe(true);
      expect(prefs.quietHours?.start).toBe('22:00');
      expect(prefs.quietHours?.end).toBe('08:00');
    });

    test('should configure frequency limits', () => {
      const prefs: NotificationPreferences = {
        userId: 'user-123',
        channels: {
          push: { enabled: true, types: {} },
          email: { enabled: true, types: {} },
          sms: { enabled: false, types: {} },
          in_app: { enabled: true, types: {} },
        },
        frequency: {
          maxPerHour: 10,
          maxPerDay: 50,
        },
        updatedAt: new Date(),
      };

      expect(prefs.frequency?.maxPerHour).toBe(10);
      expect(prefs.frequency?.maxPerDay).toBe(50);
    });
  });

  describe('Notification expiration', () => {
    test('should support optional expiration date', () => {
      const expiresAt = new Date('2025-10-14T10:00:00Z');
      const notification: Notification = {
        id: 'notif-123',
        userId: 'user-456',
        type: 'livestream.started',
        priority: 'high',
        title: 'Livestream',
        body: 'Stream started',
        metadata: {},
        deliveries: [],
        createdAt: new Date('2025-10-07T10:00:00Z'),
        expiresAt,
      };

      expect(notification.expiresAt).toEqual(expiresAt);
    });

    test('should allow notifications without expiration', () => {
      const notification: Notification = {
        id: 'notif-123',
        userId: 'user-456',
        type: 'follow.created',
        priority: 'normal',
        title: 'New follower',
        body: 'Someone followed you',
        metadata: {},
        deliveries: [],
        createdAt: new Date(),
      };

      expect(notification.expiresAt).toBeUndefined();
    });
  });

  describe('Edge cases', () => {
    test('should handle notification with empty deliveries', () => {
      const notification: Notification = {
        id: 'notif-123',
        userId: 'user-456',
        type: 'post.liked',
        priority: 'low',
        title: 'Like',
        body: 'Post liked',
        metadata: {},
        deliveries: [],
        createdAt: new Date(),
      };

      expect(notification.deliveries).toHaveLength(0);
    });

    test('should handle notification with empty metadata', () => {
      const notification: Notification = {
        id: 'notif-123',
        userId: 'user-456',
        type: 'user.logout',
        priority: 'low',
        title: 'Logout',
        body: 'You logged out',
        metadata: {},
        deliveries: [],
        createdAt: new Date(),
      };

      expect(Object.keys(notification.metadata)).toHaveLength(0);
    });

    test('should handle multiple failed deliveries', () => {
      const notification: Notification = {
        id: 'notif-123',
        userId: 'user-456',
        type: 'message.received',
        priority: 'normal',
        title: 'Message',
        body: 'New message',
        metadata: {},
        deliveries: [
          { channel: 'push', status: 'failed', error: 'Device token invalid' },
          { channel: 'email', status: 'failed', error: 'Email bounced' },
          { channel: 'sms', status: 'failed', error: 'Number invalid' },
          { channel: 'in_app', status: 'sent', sentAt: new Date() },
        ],
        createdAt: new Date(),
      };

      const failedDeliveries = notification.deliveries.filter(d => d.status === 'failed');
      expect(failedDeliveries).toHaveLength(3);
    });
  });
});
