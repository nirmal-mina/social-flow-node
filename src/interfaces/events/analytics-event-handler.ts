/**
 * Analytics Event Handler
 * 
 * Listens to domain events and transforms them into analytics events.
 * This provides a clean separation between business logic and analytics.
 * 
 * Architecture:
 * Domain Event → EventBus → AnalyticsEventHandler → AnalyticsService → ClickHouse
 * 
 * Benefits:
 * - Decouples analytics from business logic
 * - Enriches events with additional context
 * - Handles failures gracefully (analytics shouldn't break features)
 * - Enables retroactive analytics changes
 */

import { EventBus } from '../../domain/services/event-bus';
import { AnalyticsService } from '../../application/services/analytics-service';
import { EventName, EventDimensions } from '../../domain/entities/analytics-event';
import { logger } from '../../observability/logger';
import { metrics } from '../../observability/metrics';

export interface EventContext {
  userId?: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
  platform?: string;
  country?: string;
}

export class AnalyticsEventHandler {
  constructor(
    private eventBus: EventBus,
    private analyticsService: AnalyticsService
  ) {
    this.subscribeToEvents();
  }

  /**
   * Subscribe to all relevant domain events
   */
  private subscribeToEvents(): void {
    // User events
    this.eventBus.subscribe('user.created', this.handleUserSignup.bind(this));
    this.eventBus.subscribe('user.login', this.handleUserLogin.bind(this));
    this.eventBus.subscribe('user.updated', this.handleUserUpdated.bind(this));
    this.eventBus.subscribe('user.verified', this.handleUserVerified.bind(this));

    // Content events
    this.eventBus.subscribe('post.created', this.handlePostCreated.bind(this));
    this.eventBus.subscribe('post.liked', this.handlePostLiked.bind(this));
    this.eventBus.subscribe('post.unliked', this.handlePostUnliked.bind(this));
    this.eventBus.subscribe('post.shared', this.handlePostShared.bind(this));
    this.eventBus.subscribe('post.deleted', this.handlePostDeleted.bind(this));

    // Video events
    this.eventBus.subscribe('video.uploaded', this.handleVideoUploaded.bind(this));
    this.eventBus.subscribe(
      'video.transcoding.completed',
      this.handleVideoTranscodingCompleted.bind(this)
    );

    // Livestream events
    this.eventBus.subscribe(
      'livestream.started',
      this.handleLivestreamStarted.bind(this)
    );
    this.eventBus.subscribe(
      'livestream.ended',
      this.handleLivestreamEnded.bind(this)
    );

    // Social events
    this.eventBus.subscribe('user.followed', this.handleUserFollowed.bind(this));
    this.eventBus.subscribe(
      'user.unfollowed',
      this.handleUserUnfollowed.bind(this)
    );
    this.eventBus.subscribe('comment.created', this.handleCommentCreated.bind(this));
    this.eventBus.subscribe('comment.liked', this.handleCommentLiked.bind(this));

    // Search events
    this.eventBus.subscribe('search.performed', this.handleSearchPerformed.bind(this));

    // Billing events
    this.eventBus.subscribe(
      'subscription.created',
      this.handleSubscriptionStarted.bind(this)
    );
    this.eventBus.subscribe(
      'subscription.updated',
      this.handleSubscriptionUpdated.bind(this)
    );
    this.eventBus.subscribe(
      'subscription.canceled',
      this.handleSubscriptionCanceled.bind(this)
    );
    this.eventBus.subscribe('payment.succeeded', this.handlePaymentCompleted.bind(this));
    this.eventBus.subscribe('payment.failed', this.handlePaymentFailed.bind(this));

    // Notification events
    this.eventBus.subscribe(
      'notification.sent',
      this.handleNotificationSent.bind(this)
    );
    this.eventBus.subscribe(
      'notification.viewed',
      this.handleNotificationViewed.bind(this)
    );

    logger.info('AnalyticsEventHandler subscribed to domain events');
  }

  /**
   * Handle user signup
   */
  private async handleUserSignup(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('user.signup', {
        userId: event.userId,
        properties: {
          username: event.username,
          email: event.email,
          verification_method: event.verificationMethod || 'email',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('user.signup', error, event);
    }
  }

  /**
   * Handle user login
   */
  private async handleUserLogin(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('user.login', {
        userId: event.userId,
        sessionId: event.sessionId,
        properties: {
          login_method: event.loginMethod || 'password',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('user.login', error, event);
    }
  }

  /**
   * Handle user profile updated
   */
  private async handleUserUpdated(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('user.profile_updated', {
        userId: event.userId,
        properties: {
          fields_updated: event.fieldsUpdated?.join(',') || '',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('user.profile_updated', error, event);
    }
  }

  /**
   * Handle user email verified
   */
  private async handleUserVerified(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('user.email_verified', {
        userId: event.userId,
        properties: {
          verification_method: event.verificationMethod || 'email',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('user.email_verified', error, event);
    }
  }

  /**
   * Handle post created
   */
  private async handlePostCreated(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('post.created', {
        userId: event.userId,
        properties: {
          post_id: event.postId,
          content_length: event.content?.length || 0,
          has_media: event.hasMedia || false,
          media_count: event.mediaCount || 0,
          hashtag_count: event.hashtags?.length || 0,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('post.created', error, event);
    }
  }

  /**
   * Handle post liked
   */
  private async handlePostLiked(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('post.liked', {
        userId: event.userId,
        properties: {
          post_id: event.postId,
          author_id: event.authorId,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('post.liked', error, event);
    }
  }

  /**
   * Handle post unliked
   */
  private async handlePostUnliked(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('post.unliked', {
        userId: event.userId,
        properties: {
          post_id: event.postId,
          author_id: event.authorId,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('post.unliked', error, event);
    }
  }

  /**
   * Handle post shared
   */
  private async handlePostShared(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('post.shared', {
        userId: event.userId,
        properties: {
          post_id: event.postId,
          share_method: event.shareMethod || 'link',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('post.shared', error, event);
    }
  }

  /**
   * Handle post deleted
   */
  private async handlePostDeleted(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('post.deleted', {
        userId: event.userId,
        properties: {
          post_id: event.postId,
          reason: event.reason || 'user_initiated',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('post.deleted', error, event);
    }
  }

  /**
   * Handle video uploaded
   */
  private async handleVideoUploaded(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('video.uploaded', {
        userId: event.userId,
        properties: {
          video_id: event.videoId,
          file_size: event.fileSize || 0,
          duration: event.duration || 0,
          format: event.format || 'unknown',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('video.uploaded', error, event);
    }
  }

  /**
   * Handle video transcoding completed
   */
  private async handleVideoTranscodingCompleted(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('video.transcoding_completed', {
        userId: event.userId,
        properties: {
          video_id: event.videoId,
          processing_time: event.processingTime || 0,
          output_formats: event.outputFormats?.join(',') || '',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('video.transcoding_completed', error, event);
    }
  }

  /**
   * Handle livestream started
   */
  private async handleLivestreamStarted(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('livestream.started', {
        userId: event.userId,
        properties: {
          stream_id: event.streamId,
          title: event.title || '',
          category: event.category || '',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('livestream.started', error, event);
    }
  }

  /**
   * Handle livestream ended
   */
  private async handleLivestreamEnded(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('livestream.ended', {
        userId: event.userId,
        properties: {
          stream_id: event.streamId,
          duration: event.duration || 0,
          peak_viewers: event.peakViewers || 0,
          total_viewers: event.totalViewers || 0,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('livestream.ended', error, event);
    }
  }

  /**
   * Handle user followed
   */
  private async handleUserFollowed(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('user.followed', {
        userId: event.followerId,
        properties: {
          followed_user_id: event.followedId,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('user.followed', error, event);
    }
  }

  /**
   * Handle user unfollowed
   */
  private async handleUserUnfollowed(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('user.unfollowed', {
        userId: event.followerId,
        properties: {
          unfollowed_user_id: event.followedId,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('user.unfollowed', error, event);
    }
  }

  /**
   * Handle comment created
   */
  private async handleCommentCreated(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('comment.created', {
        userId: event.userId,
        properties: {
          comment_id: event.commentId,
          post_id: event.postId,
          content_length: event.content?.length || 0,
          is_reply: event.parentCommentId ? true : false,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('comment.created', error, event);
    }
  }

  /**
   * Handle comment liked
   */
  private async handleCommentLiked(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('comment.liked', {
        userId: event.userId,
        properties: {
          comment_id: event.commentId,
          author_id: event.authorId,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('comment.liked', error, event);
    }
  }

  /**
   * Handle search performed
   */
  private async handleSearchPerformed(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('search.performed', {
        userId: event.userId,
        sessionId: event.sessionId,
        properties: {
          query: event.query,
          search_type: event.searchType || 'all',
          result_count: event.resultCount || 0,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('search.performed', error, event);
    }
  }

  /**
   * Handle subscription started
   */
  private async handleSubscriptionStarted(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('subscription.started', {
        userId: event.userId,
        properties: {
          subscription_id: event.subscriptionId,
          plan: event.plan,
          price: event.price || 0,
          billing_period: event.billingPeriod || 'monthly',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('subscription.started', error, event);
    }
  }

  /**
   * Handle subscription updated
   */
  private async handleSubscriptionUpdated(event: any): Promise<void> {
    try {
      const eventName: EventName =
        event.newPlan > event.oldPlan
          ? 'subscription.upgraded'
          : 'subscription.downgraded';

      await this.analyticsService.trackEvent(eventName, {
        userId: event.userId,
        properties: {
          subscription_id: event.subscriptionId,
          old_plan: event.oldPlan,
          new_plan: event.newPlan,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('subscription.updated', error, event);
    }
  }

  /**
   * Handle subscription canceled
   */
  private async handleSubscriptionCanceled(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('subscription.canceled', {
        userId: event.userId,
        properties: {
          subscription_id: event.subscriptionId,
          plan: event.plan,
          reason: event.reason || 'user_initiated',
          cancel_at_period_end: event.cancelAtPeriodEnd || false,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('subscription.canceled', error, event);
    }
  }

  /**
   * Handle payment completed
   */
  private async handlePaymentCompleted(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('payment.completed', {
        userId: event.userId,
        properties: {
          payment_id: event.paymentId,
          amount: event.amount || 0,
          currency: event.currency || 'USD',
          payment_method: event.paymentMethod || 'card',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('payment.completed', error, event);
    }
  }

  /**
   * Handle payment failed
   */
  private async handlePaymentFailed(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('payment.failed', {
        userId: event.userId,
        properties: {
          payment_id: event.paymentId,
          amount: event.amount || 0,
          currency: event.currency || 'USD',
          failure_reason: event.failureReason || 'unknown',
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('payment.failed', error, event);
    }
  }

  /**
   * Handle notification sent
   */
  private async handleNotificationSent(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('notification.sent', {
        userId: event.userId,
        properties: {
          notification_id: event.notificationId,
          type: event.type,
          channel: event.channel,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('notification.sent', error, event);
    }
  }

  /**
   * Handle notification viewed
   */
  private async handleNotificationViewed(event: any): Promise<void> {
    try {
      await this.analyticsService.trackEvent('notification.viewed', {
        userId: event.userId,
        properties: {
          notification_id: event.notificationId,
          type: event.type,
        },
        dimensions: this.extractDimensions(event.context),
      });
    } catch (error) {
      this.logError('notification.viewed', error, event);
    }
  }

  /**
   * Extract dimensions from event context
   */
  private extractDimensions(context?: EventContext): EventDimensions {
    if (!context) {
      return {};
    }

    return {
      platform: context.platform as any,
      country: context.country,
      // Add more dimension extraction as needed
    };
  }

  /**
   * Log error without breaking the application
   */
  private logError(eventName: string, error: any, event: any): void {
    logger.error('Failed to track analytics event', {
      error,
      eventName,
      event,
    });

    metrics.increment('analytics.event_handler.error', {
      event_name: eventName,
    });
  }
}
