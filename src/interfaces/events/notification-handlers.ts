/**
 * Notification Event Handlers
 * Listens to domain events and sends notifications
 */

import { logger } from '@observability/logger.js';
import { SendNotificationUseCase } from '../use-cases/notifications/send-notification.js';
import type { NotificationType, NotificationPriority } from '@domain/entities/notification.js';

/**
 * Base Event
 */
interface DomainEvent {
  type: string;
  timestamp: Date;
  userId: string;
  metadata: Record<string, any>;
}

/**
 * Notification Event Handlers
 */
export class NotificationEventHandlers {
  constructor(private readonly sendNotification: SendNotificationUseCase) {}

  /**
   * Handle post mentioned event
   */
  async handlePostMentioned(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling post mentioned event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, postId, postContent } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'post.mentioned',
      priority: 'normal',
      title: `${actorName} mentioned you`,
      body: `${actorName} mentioned you in a post`,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        postId,
        postContent,
        postUrl: `https://socialflow.com/posts/${postId}`,
      },
      channels: ['push', 'email', 'in_app'],
    });
  }

  /**
   * Handle post liked event
   */
  async handlePostLiked(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling post liked event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, postId } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'post.liked',
      priority: 'low',
      title: `${actorName} liked your post`,
      body: `${actorName} liked your post`,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        postId,
        postUrl: `https://socialflow.com/posts/${postId}`,
      },
      channels: ['push', 'in_app'],
    });
  }

  /**
   * Handle post shared event
   */
  async handlePostShared(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling post shared event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, postId } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'post.shared',
      priority: 'normal',
      title: `${actorName} shared your post`,
      body: `${actorName} shared your post`,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        postId,
        postUrl: `https://socialflow.com/posts/${postId}`,
      },
      channels: ['push', 'in_app'],
    });
  }

  /**
   * Handle comment created event
   */
  async handleCommentCreated(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling comment created event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, postId, commentId, commentContent } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'comment.created',
      priority: 'normal',
      title: `${actorName} commented on your post`,
      body: commentContent,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        postId,
        commentId,
        commentContent,
        postUrl: `https://socialflow.com/posts/${postId}#comment-${commentId}`,
      },
      channels: ['push', 'email', 'in_app'],
    });
  }

  /**
   * Handle comment mentioned event
   */
  async handleCommentMentioned(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling comment mentioned event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, postId, commentId, commentContent } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'comment.mentioned',
      priority: 'normal',
      title: `${actorName} mentioned you in a comment`,
      body: commentContent,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        postId,
        commentId,
        commentContent,
        postUrl: `https://socialflow.com/posts/${postId}#comment-${commentId}`,
      },
      channels: ['push', 'email', 'in_app'],
    });
  }

  /**
   * Handle comment liked event
   */
  async handleCommentLiked(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling comment liked event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, postId, commentId } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'comment.liked',
      priority: 'low',
      title: `${actorName} liked your comment`,
      body: `${actorName} liked your comment`,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        postId,
        commentId,
        postUrl: `https://socialflow.com/posts/${postId}#comment-${commentId}`,
      },
      channels: ['push', 'in_app'],
    });
  }

  /**
   * Handle follow created event
   */
  async handleFollowCreated(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling follow created event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, actorBio, actorAvatar } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'follow.created',
      priority: 'normal',
      title: `${actorName} started following you`,
      body: `${actorName} is now following you`,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        actorBio,
        actorAvatar,
        profileUrl: `https://socialflow.com/@${actorHandle}`,
      },
      channels: ['push', 'email', 'in_app'],
    });
  }

  /**
   * Handle livestream started event
   */
  async handleLivestreamStarted(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling livestream started event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, livestreamId, streamTitle, thumbnailUrl } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'livestream.started',
      priority: 'high',
      title: `${actorName} is live now!`,
      body: streamTitle,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        livestreamId,
        streamTitle,
        thumbnailUrl,
        streamUrl: `https://socialflow.com/live/${livestreamId}`,
      },
      channels: ['push', 'email', 'in_app'],
    });
  }

  /**
   * Handle video published event
   */
  async handleVideoPublished(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling video published event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, videoId, videoTitle, thumbnailUrl } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'video.published',
      priority: 'normal',
      title: `${actorName} posted a new video`,
      body: videoTitle,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        videoId,
        videoTitle,
        thumbnailUrl,
        videoUrl: `https://socialflow.com/videos/${videoId}`,
      },
      channels: ['push', 'in_app'],
    });
  }

  /**
   * Handle message received event
   */
  async handleMessageReceived(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling message received event');

    const { userId, metadata } = event;
    const { actorId, actorName, actorHandle, messageId, messageContent } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'message.received',
      priority: 'high',
      title: `Message from ${actorName}`,
      body: messageContent,
      metadata: {
        actorId,
        actorName,
        actorHandle,
        messageId,
        messageUrl: `https://socialflow.com/messages/${actorId}`,
      },
      channels: ['push', 'in_app'],
    });
  }

  /**
   * Handle subscription expired event
   */
  async handleSubscriptionExpired(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling subscription expired event');

    const { userId, metadata } = event;
    const { planName, expiryDate } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'subscription.expired',
      priority: 'urgent',
      title: 'Your subscription has expired',
      body: `Your ${planName} subscription expired on ${expiryDate}`,
      metadata: {
        planName,
        expiryDate,
        renewUrl: 'https://socialflow.com/settings/billing',
      },
      channels: ['push', 'email', 'sms', 'in_app'],
    });
  }

  /**
   * Handle subscription renewed event
   */
  async handleSubscriptionRenewed(event: DomainEvent): Promise<void> {
    logger.info({ event }, 'Handling subscription renewed event');

    const { userId, metadata } = event;
    const { planName, nextBillingDate } = metadata;

    await this.sendNotification.execute({
      userId,
      type: 'subscription.renewed',
      priority: 'normal',
      title: 'Subscription renewed',
      body: `Your ${planName} subscription has been renewed`,
      metadata: {
        planName,
        nextBillingDate,
        billingUrl: 'https://socialflow.com/settings/billing',
      },
      channels: ['email', 'in_app'],
    });
  }

  /**
   * Register all event handlers
   */
  registerHandlers(eventBus: any): void {
    eventBus.on('post.mentioned', this.handlePostMentioned.bind(this));
    eventBus.on('post.liked', this.handlePostLiked.bind(this));
    eventBus.on('post.shared', this.handlePostShared.bind(this));
    eventBus.on('comment.created', this.handleCommentCreated.bind(this));
    eventBus.on('comment.mentioned', this.handleCommentMentioned.bind(this));
    eventBus.on('comment.liked', this.handleCommentLiked.bind(this));
    eventBus.on('follow.created', this.handleFollowCreated.bind(this));
    eventBus.on('livestream.started', this.handleLivestreamStarted.bind(this));
    eventBus.on('video.published', this.handleVideoPublished.bind(this));
    eventBus.on('message.received', this.handleMessageReceived.bind(this));
    eventBus.on('subscription.expired', this.handleSubscriptionExpired.bind(this));
    eventBus.on('subscription.renewed', this.handleSubscriptionRenewed.bind(this));

    logger.info('Notification event handlers registered');
  }
}
