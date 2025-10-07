/**
 * Update Subscription Use Case
 * Change subscription plan
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import type { Subscription, SubscriptionPlan, SUBSCRIPTION_PLANS } from '@domain/entities/subscription.js';
import { StripeService } from '@infrastructure/billing/stripe-service.js';

export interface UpdateSubscriptionRequest {
  userId: string;
  newPlan: SubscriptionPlan;
  prorationBehavior?: 'create_prorations' | 'none' | 'always_invoice';
}

/**
 * Update Subscription Use Case
 */
export class UpdateSubscriptionUseCase {
  constructor(
    private readonly stripeService: StripeService,
    private readonly cache: CacheService,
  ) {}

  async execute(request: UpdateSubscriptionRequest): Promise<Subscription> {
    const { userId, newPlan, prorationBehavior = 'create_prorations' } = request;

    logger.info({ userId, newPlan }, 'Updating subscription');

    try {
      // Get current subscription
      const current = await this.getSubscription(userId);

      if (!current) {
        throw new Error('No subscription found');
      }

      // Check if already on this plan
      if (current.plan === newPlan) {
        logger.info({ userId, plan: newPlan }, 'Already on this plan');
        return current;
      }

      // Downgrading to free
      if (newPlan === 'free') {
        return this.downgradeToFree(current);
      }

      // Upgrading from free
      if (current.plan === 'free') {
        throw new Error('Cannot upgrade from free plan directly. Create new subscription.');
      }

      // Update Stripe subscription
      const priceId = this.stripeService.getPriceIdByPlan(newPlan);

      if (!priceId) {
        throw new Error(`No price ID configured for plan: ${newPlan}`);
      }

      const stripeSubscription = await this.stripeService.updateSubscription({
        subscriptionId: current.stripeSubscriptionId!,
        priceId,
        prorationBehavior,
      });

      // Update our subscription record
      const updated: Subscription = {
        ...current,
        plan: newPlan,
        status: stripeSubscription.status,
        stripePriceId: priceId,
        limits: SUBSCRIPTION_PLANS[newPlan],
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        updatedAt: new Date(),
      };

      // Store updated subscription
      await this.storeSubscription(updated);

      logger.info({ userId, oldPlan: current.plan, newPlan }, 'Subscription updated');

      return updated;
    } catch (error) {
      logger.error({ error, userId, newPlan }, 'Failed to update subscription');
      throw error;
    }
  }

  /**
   * Downgrade to free plan
   */
  private async downgradeToFree(current: Subscription): Promise<Subscription> {
    logger.info({ userId: current.userId }, 'Downgrading to free plan');

    // Cancel Stripe subscription at period end
    if (current.stripeSubscriptionId) {
      await this.stripeService.cancelSubscription(current.stripeSubscriptionId, true);
    }

    // Update to free plan at period end
    const updated: Subscription = {
      ...current,
      cancelAtPeriodEnd: true,
      updatedAt: new Date(),
    };

    await this.storeSubscription(updated);

    return updated;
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
