/**
 * Stripe Webhook Handler
 * Handles Stripe webhook events
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import type { Subscription, SUBSCRIPTION_PLANS } from '@domain/entities/subscription.js';
import { StripeService } from '@infrastructure/billing/stripe-service.js';

/**
 * Stripe Webhook Handler
 * AWS Lambda handler for Stripe webhooks
 */
export class StripeWebhookHandler {
  constructor(
    private readonly stripeService: StripeService,
    private readonly cache: CacheService,
    private readonly webhookSecret: string,
  ) {}

  /**
   * Handle webhook event
   */
  async handleWebhook(payload: string, signature: string): Promise<void> {
    logger.info('Processing Stripe webhook');

    try {
      // Verify webhook signature
      const event = this.stripeService.constructWebhookEvent(
        payload,
        signature,
        this.webhookSecret
      );

      logger.info({ eventType: event.type, eventId: event.id }, 'Webhook event received');

      // Route to appropriate handler
      switch (event.type) {
        // Subscription events
        case 'customer.subscription.created':
          await this.handleSubscriptionCreated(event.data.object as any);
          break;
        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(event.data.object as any);
          break;
        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(event.data.object as any);
          break;
        case 'customer.subscription.trial_will_end':
          await this.handleTrialWillEnd(event.data.object as any);
          break;

        // Invoice events
        case 'invoice.payment_succeeded':
          await this.handleInvoicePaymentSucceeded(event.data.object as any);
          break;
        case 'invoice.payment_failed':
          await this.handleInvoicePaymentFailed(event.data.object as any);
          break;
        case 'invoice.finalized':
          await this.handleInvoiceFinalized(event.data.object as any);
          break;

        // Payment events
        case 'payment_intent.succeeded':
          await this.handlePaymentIntentSucceeded(event.data.object as any);
          break;
        case 'payment_intent.payment_failed':
          await this.handlePaymentIntentFailed(event.data.object as any);
          break;

        // Payment method events
        case 'payment_method.attached':
          await this.handlePaymentMethodAttached(event.data.object as any);
          break;

        default:
          logger.info({ eventType: event.type }, 'Unhandled webhook event type');
      }

      logger.info({ eventType: event.type, eventId: event.id }, 'Webhook event processed');
    } catch (error) {
      logger.error({ error }, 'Failed to process webhook');
      throw error;
    }
  }

  /**
   * Handle subscription created
   */
  private async handleSubscriptionCreated(stripeSubscription: any): Promise<void> {
    logger.info({ subscriptionId: stripeSubscription.id }, 'Handling subscription created');

    // Get user ID from customer metadata
    const userId = await this.getUserIdFromCustomer(stripeSubscription.customer);

    if (!userId) {
      logger.warn({ customerId: stripeSubscription.customer }, 'No user ID found for customer');
      return;
    }

    // Determine plan from price
    const plan = this.getPlanFromPrice(stripeSubscription.items.data[0].price.id);

    // Create subscription record
    const subscription = this.mapStripeSubscription(userId, plan, stripeSubscription);
    await this.storeSubscription(subscription);

    logger.info({ userId, subscriptionId: subscription.id }, 'Subscription created');
  }

  /**
   * Handle subscription updated
   */
  private async handleSubscriptionUpdated(stripeSubscription: any): Promise<void> {
    logger.info({ subscriptionId: stripeSubscription.id }, 'Handling subscription updated');

    const userId = await this.getUserIdFromCustomer(stripeSubscription.customer);

    if (!userId) {
      return;
    }

    const plan = this.getPlanFromPrice(stripeSubscription.items.data[0].price.id);
    const subscription = this.mapStripeSubscription(userId, plan, stripeSubscription);
    await this.storeSubscription(subscription);

    logger.info({ userId, subscriptionId: subscription.id }, 'Subscription updated');
  }

  /**
   * Handle subscription deleted
   */
  private async handleSubscriptionDeleted(stripeSubscription: any): Promise<void> {
    logger.info({ subscriptionId: stripeSubscription.id }, 'Handling subscription deleted');

    const userId = await this.getUserIdFromCustomer(stripeSubscription.customer);

    if (!userId) {
      return;
    }

    // Create free subscription
    const freeSubscription: Subscription = {
      id: this.generateId(),
      userId,
      plan: 'free',
      status: 'active',
      stripeCustomerId: stripeSubscription.customer,
      limits: { } as any, // Would need SUBSCRIPTION_PLANS.free
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.storeSubscription(freeSubscription);

    logger.info({ userId }, 'Subscription deleted, reverted to free plan');
  }

  /**
   * Handle trial will end
   */
  private async handleTrialWillEnd(stripeSubscription: any): Promise<void> {
    logger.info({ subscriptionId: stripeSubscription.id }, 'Handling trial will end');

    const userId = await this.getUserIdFromCustomer(stripeSubscription.customer);

    if (!userId) {
      return;
    }

    // TODO: Send notification to user about trial ending
    logger.info({ userId, trialEnd: stripeSubscription.trial_end }, 'Trial ending soon');
  }

  /**
   * Handle invoice payment succeeded
   */
  private async handleInvoicePaymentSucceeded(invoice: any): Promise<void> {
    logger.info({ invoiceId: invoice.id }, 'Handling invoice payment succeeded');

    const userId = await this.getUserIdFromCustomer(invoice.customer);

    if (!userId) {
      return;
    }

    // Store invoice
    await this.storeInvoice(userId, invoice);

    // TODO: Send receipt email
    logger.info({ userId, amount: invoice.amount_paid }, 'Invoice paid');
  }

  /**
   * Handle invoice payment failed
   */
  private async handleInvoicePaymentFailed(invoice: any): Promise<void> {
    logger.info({ invoiceId: invoice.id }, 'Handling invoice payment failed');

    const userId = await this.getUserIdFromCustomer(invoice.customer);

    if (!userId) {
      return;
    }

    // TODO: Send payment failed notification
    logger.warn({ userId, amount: invoice.amount_due }, 'Invoice payment failed');
  }

  /**
   * Handle invoice finalized
   */
  private async handleInvoiceFinalized(invoice: any): Promise<void> {
    logger.info({ invoiceId: invoice.id }, 'Handling invoice finalized');

    const userId = await this.getUserIdFromCustomer(invoice.customer);

    if (!userId) {
      return;
    }

    await this.storeInvoice(userId, invoice);
  }

  /**
   * Handle payment intent succeeded
   */
  private async handlePaymentIntentSucceeded(paymentIntent: any): Promise<void> {
    logger.info({ 
      paymentIntentId: paymentIntent.id,
      amount: paymentIntent.amount 
    }, 'Payment succeeded');
  }

  /**
   * Handle payment intent failed
   */
  private async handlePaymentIntentFailed(paymentIntent: any): Promise<void> {
    logger.warn({ 
      paymentIntentId: paymentIntent.id,
      error: paymentIntent.last_payment_error 
    }, 'Payment failed');
  }

  /**
   * Handle payment method attached
   */
  private async handlePaymentMethodAttached(paymentMethod: any): Promise<void> {
    logger.info({ 
      paymentMethodId: paymentMethod.id,
      customerId: paymentMethod.customer 
    }, 'Payment method attached');
  }

  /**
   * Get user ID from customer
   */
  private async getUserIdFromCustomer(customerId: string): Promise<string | null> {
    try {
      // Get customer from cache or Stripe
      const key = `stripe_customer:${customerId}`;
      const cached = await this.cache.get<string>(key);
      
      if (cached) {
        return cached;
      }

      // TODO: Fetch from database or Stripe customer metadata
      return null;
    } catch (error) {
      logger.error({ error, customerId }, 'Failed to get user ID');
      return null;
    }
  }

  /**
   * Get plan from price ID
   */
  private getPlanFromPrice(priceId: string): any {
    // Map price IDs to plans
    const priceMap: Record<string, string> = {
      [process.env.STRIPE_PRO_PRICE_ID || '']: 'pro',
      [process.env.STRIPE_ENTERPRISE_PRICE_ID || '']: 'enterprise',
    };

    return priceMap[priceId] || 'free';
  }

  /**
   * Map Stripe subscription to our model
   */
  private mapStripeSubscription(
    userId: string,
    plan: any,
    stripeSubscription: any
  ): Subscription {
    return {
      id: this.generateId(),
      userId,
      plan,
      status: stripeSubscription.status,
      stripeCustomerId: stripeSubscription.customer,
      stripeSubscriptionId: stripeSubscription.id,
      stripePriceId: stripeSubscription.items.data[0].price.id,
      limits: {} as any, // Would need SUBSCRIPTION_PLANS[plan]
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
    await this.cache.set(key, subscription, 86400 * 7);
  }

  /**
   * Store invoice
   */
  private async storeInvoice(userId: string, invoice: any): Promise<void> {
    const key = `invoice:${invoice.id}`;
    await this.cache.set(key, {
      id: invoice.id,
      userId,
      stripeInvoiceId: invoice.id,
      amountDue: invoice.amount_due,
      amountPaid: invoice.amount_paid,
      currency: invoice.currency,
      status: invoice.status,
      hostedInvoiceUrl: invoice.hosted_invoice_url,
      invoicePdf: invoice.invoice_pdf,
      createdAt: new Date(invoice.created * 1000),
      dueDate: invoice.due_date ? new Date(invoice.due_date * 1000) : undefined,
      paidAt: invoice.status_transitions?.paid_at 
        ? new Date(invoice.status_transitions.paid_at * 1000) 
        : undefined,
    }, 86400 * 365); // 1 year
  }

  /**
   * Generate ID
   */
  private generateId(): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * AWS Lambda handler
 */
export async function handler(event: any): Promise<any> {
  const stripeService = new StripeService(process.env.STRIPE_SECRET_KEY || '');
  const cache = {} as any; // Would be actual cache service
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

  const webhookHandler = new StripeWebhookHandler(stripeService, cache, webhookSecret);

  try {
    await webhookHandler.handleWebhook(
      event.body,
      event.headers['stripe-signature']
    );

    return {
      statusCode: 200,
      body: JSON.stringify({ received: true }),
    };
  } catch (error) {
    logger.error({ error }, 'Webhook handler failed');
    
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Webhook handler failed' }),
    };
  }
}
