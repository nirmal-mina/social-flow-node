/**
 * Create Subscription Use Case
 * Create or upgrade subscription
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import type { Subscription, SubscriptionPlan, SUBSCRIPTION_PLANS } from '@domain/entities/subscription.js';
import { StripeService } from '@infrastructure/billing/stripe-service.js';

export interface CreateSubscriptionRequest {
  userId: string;
  email: string;
  name: string;
  plan: SubscriptionPlan;
  paymentMethodId?: string;
  trialDays?: number;
}

export interface CreateSubscriptionResponse {
  subscription: Subscription;
  clientSecret?: string;
  requiresPayment: boolean;
}

/**
 * Create Subscription Use Case
 */
export class CreateSubscriptionUseCase {
  constructor(
    private readonly stripeService: StripeService,
    private readonly cache: CacheService,
  ) {}

  async execute(request: CreateSubscriptionRequest): Promise<CreateSubscriptionResponse> {
    const { userId, email, name, plan, paymentMethodId, trialDays } = request;

    logger.info({ userId, plan }, 'Creating subscription');

    try {
      // Free plan doesn't require Stripe
      if (plan === 'free') {
        const subscription = await this.createFreeSubscription(userId);
        return {
          subscription,
          requiresPayment: false,
        };
      }

      // Get or create Stripe customer
      const customer = await this.stripeService.getOrCreateCustomer({
        userId,
        email,
        name,
      });

      // Attach payment method if provided
      if (paymentMethodId) {
        await this.stripeService.createPaymentMethod(customer.id, paymentMethodId);
      }

      // Get price ID for plan
      const priceId = this.stripeService.getPriceIdByPlan(plan);

      if (!priceId) {
        throw new Error(`No price ID configured for plan: ${plan}`);
      }

      // Create Stripe subscription
      const stripeSubscription = await this.stripeService.createSubscription({
        customerId: customer.id,
        priceId,
        trialDays,
      });

      // Create our subscription record
      const subscription = this.mapStripeSubscription(userId, plan, customer.id, stripeSubscription);

      // Store in cache
      await this.storeSubscription(subscription);

      // Get client secret for payment if needed
      let clientSecret: string | undefined;
      let requiresPayment = false;

      if (stripeSubscription.latest_invoice) {
        const invoice = stripeSubscription.latest_invoice as any;
        if (invoice.payment_intent) {
          const paymentIntent = invoice.payment_intent as any;
          clientSecret = paymentIntent.client_secret;
          requiresPayment = paymentIntent.status === 'requires_payment_method';
        }
      }

      logger.info({ userId, plan, subscriptionId: subscription.id }, 'Subscription created');

      return {
        subscription,
        clientSecret,
        requiresPayment,
      };
    } catch (error) {
      logger.error({ error, userId, plan }, 'Failed to create subscription');
      throw error;
    }
  }

  /**
   * Create free subscription
   */
  private async createFreeSubscription(userId: string): Promise<Subscription> {
    const now = new Date();
    const subscription: Subscription = {
      id: this.generateId(),
      userId,
      plan: 'free',
      status: 'active',
      stripeCustomerId: '',
      limits: SUBSCRIPTION_PLANS.free,
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getFullYear() + 100, 0, 1), // Far future
      cancelAtPeriodEnd: false,
      createdAt: now,
      updatedAt: now,
    };

    await this.storeSubscription(subscription);

    return subscription;
  }

  /**
   * Map Stripe subscription to our model
   */
  private mapStripeSubscription(
    userId: string,
    plan: SubscriptionPlan,
    customerId: string,
    stripeSubscription: any
  ): Subscription {
    return {
      id: this.generateId(),
      userId,
      plan,
      status: stripeSubscription.status,
      stripeCustomerId: customerId,
      stripeSubscriptionId: stripeSubscription.id,
      stripePriceId: stripeSubscription.items.data[0].price.id,
      limits: SUBSCRIPTION_PLANS[plan],
      currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
      currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
      cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
      canceledAt: stripeSubscription.canceled_at 
        ? new Date(stripeSubscription.canceled_at * 1000) 
        : undefined,
      trialStart: stripeSubscription.trial_start 
        ? new Date(stripeSubscription.trial_start * 1000) 
        : undefined,
      trialEnd: stripeSubscription.trial_end 
        ? new Date(stripeSubscription.trial_end * 1000) 
        : undefined,
      createdAt: new Date(stripeSubscription.created * 1000),
      updatedAt: new Date(),
    };
  }

  /**
   * Store subscription
   */
  private async storeSubscription(subscription: Subscription): Promise<void> {
    const key = `subscription:${subscription.userId}`;
    await this.cache.set(key, subscription, 86400 * 7); // 7 days
  }

  /**
   * Generate ID
   */
  private generateId(): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
