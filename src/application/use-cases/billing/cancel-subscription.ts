/**
 * Cancel Subscription Use Case
 * Cancel user subscription
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import type { Subscription, SUBSCRIPTION_PLANS } from '@domain/entities/subscription.js';
import { StripeService } from '@infrastructure/billing/stripe-service.js';

export interface CancelSubscriptionRequest {
  userId: string;
  cancelAtPeriodEnd: boolean;
  reason?: string;
}

/**
 * Cancel Subscription Use Case
 */
export class CancelSubscriptionUseCase {
  constructor(
    private readonly stripeService: StripeService,
    private readonly cache: CacheService,
  ) {}

  async execute(request: CancelSubscriptionRequest): Promise<Subscription> {
    const { userId, cancelAtPeriodEnd, reason } = request;

    logger.info({ userId, cancelAtPeriodEnd, reason }, 'Canceling subscription');

    try {
      // Get current subscription
      const current = await this.getSubscription(userId);

      if (!current) {
        throw new Error('No subscription found');
      }

      // Already canceled
      if (current.cancelAtPeriodEnd) {
        logger.info({ userId }, 'Subscription already canceled');
        return current;
      }

      // Free plan - just mark as canceled
      if (current.plan === 'free') {
        const updated: Subscription = {
          ...current,
          status: 'canceled',
          cancelAtPeriodEnd: true,
          canceledAt: new Date(),
          updatedAt: new Date(),
        };

        await this.storeSubscription(updated);
        return updated;
      }

      // Cancel Stripe subscription
      const stripeSubscription = await this.stripeService.cancelSubscription(
        current.stripeSubscriptionId!,
        cancelAtPeriodEnd
      );

      // Update our subscription record
      const updated: Subscription = {
        ...current,
        status: stripeSubscription.status,
        cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
        canceledAt: stripeSubscription.canceled_at 
          ? new Date(stripeSubscription.canceled_at * 1000)
          : new Date(),
        updatedAt: new Date(),
      };

      // Store updated subscription
      await this.storeSubscription(updated);

      logger.info({ userId, cancelAtPeriodEnd }, 'Subscription canceled');

      return updated;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to cancel subscription');
      throw error;
    }
  }

  /**
   * Get subscription
   */
  private async getSubscription(userId: string): Promise<Subscription | null> {
    const key = `subscription:${userId}`;
    return this.cache.get<Subscription>(key);
  }

  /**
   * Store subscription
   */
  private async storeSubscription(subscription: Subscription): Promise<void> {
    const key = `subscription:${subscription.userId}`;
    await this.cache.set(key, subscription, 86400 * 7);
  }
}
