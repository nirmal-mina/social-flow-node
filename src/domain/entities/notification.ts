/**
 * Notification Entity
 * Represents a notification sent to a user
 */

export type NotificationType =
  | 'post.mentioned'
  | 'post.liked'
  | 'post.shared'
  | 'comment.created'
  | 'comment.mentioned'
  | 'comment.liked'
  | 'follow.created'
  | 'livestream.started'
  | 'video.published'
  | 'message.received'
  | 'subscription.expired'
  | 'subscription.renewed';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export type NotificationChannel = 'push' | 'email' | 'sms' | 'in_app';

export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'read';

export interface NotificationMetadata {
  postId?: string;
  commentId?: string;
  userId?: string;
  livestreamId?: string;
  videoId?: string;
  messageId?: string;
  [key: string]: any;
}

export interface NotificationDelivery {
  channel: NotificationChannel;
  status: NotificationStatus;
  sentAt?: Date;
  readAt?: Date;
  error?: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  body: string;
  metadata: NotificationMetadata;
  deliveries: NotificationDelivery[];
  createdAt: Date;
  expiresAt?: Date;
}

export interface NotificationPreferences {
  userId: string;
  channels: {
    [K in NotificationChannel]: {
      enabled: boolean;
      types: {
        [T in NotificationType]?: boolean;
      };
    };
  };
  quietHours?: {
    enabled: boolean;
    start: string; // HH:mm format
    end: string;
    timezone: string;
  };
  frequency?: {
    maxPerHour: number;
    maxPerDay: number;
  };
  updatedAt: Date;
}
