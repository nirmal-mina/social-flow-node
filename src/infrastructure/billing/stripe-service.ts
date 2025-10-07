/**
 * Stripe Service
 * Handles Stripe API interactions
 */

import Stripe from 'stripe';
import { logger } from '@observability/logger.js';
import type { SubscriptionPlan } from '@domain/entities/subscription.js';

export interface CreateCustomerRequest {
  userId: string;
  email: string;
  name: string;
}

export interface CreateSubscriptionRequest {
  customerId: string;
  priceId: string;
  trialDays?: number;
}

export interface UpdateSubscriptionRequest {
  subscriptionId: string;
  priceId: string;
  prorationBehavior?: 'create_prorations' | 'none' | 'always_invoice';
}

/**
 * Stripe Service
 * Integration with Stripe API
 */
export class StripeService {
  private readonly stripe: Stripe;

  constructor(apiKey: string) {
    this.stripe = new Stripe(apiKey, {
      apiVersion: '2024-10-28.acacia',
      typescript: true,
    });
  }

  /**
   * Create Stripe customer
   */
  async createCustomer(request: CreateCustomerRequest): Promise<Stripe.Customer> {
    const { userId, email, name } = request;

    logger.info({ userId, email }, 'Creating Stripe customer');

    try {
      const customer = await this.stripe.customers.create({
        email,
        name,
        metadata: {
          userId,
        },
      });

      logger.info({ userId, customerId: customer.id }, 'Stripe customer created');

      return customer;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to create Stripe customer');
      throw error;
    }
  }

  /**
   * Get or create customer
   */
  async getOrCreateCustomer(request: CreateCustomerRequest): Promise<Stripe.Customer> {
    const { userId, email } = request;

    // Search for existing customer
    const customers = await this.stripe.customers.list({
      email,
      limit: 1,
    });

    if (customers.data.length > 0) {
      logger.info({ userId, customerId: customers.data[0].id }, 'Found existing Stripe customer');
      return customers.data[0];
    }

    // Create new customer
    return this.createCustomer(request);
  }

  /**
   * Create subscription
   */
  async createSubscription(request: CreateSubscriptionRequest): Promise<Stripe.Subscription> {
    const { customerId, priceId, trialDays } = request;

    logger.info({ customerId, priceId, trialDays }, 'Creating Stripe subscription');

    try {
      const subscription = await this.stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: priceId }],
        trial_period_days: trialDays,
        payment_behavior: 'default_incomplete',
        payment_settings: {
          save_default_payment_method: 'on_subscription',
        },
        expand: ['latest_invoice.payment_intent'],
      });

      logger.info({ 
        customerId, 
        subscriptionId: subscription.id 
      }, 'Stripe subscription created');

      return subscription;
    } catch (error) {
      logger.error({ error, customerId, priceId }, 'Failed to create Stripe subscription');
      throw error;
    }
  }

  /**
   * Update subscription
   */
  async updateSubscription(request: UpdateSubscriptionRequest): Promise<Stripe.Subscription> {
    const { subscriptionId, priceId, prorationBehavior = 'create_prorations' } = request;

    logger.info({ subscriptionId, priceId }, 'Updating Stripe subscription');

    try {
      const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);

      const updated = await this.stripe.subscriptions.update(subscriptionId, {
        items: [
          {
            id: subscription.items.data[0].id,
            price: priceId,
          },
        ],
        proration_behavior: prorationBehavior,
      });

      logger.info({ subscriptionId, priceId }, 'Stripe subscription updated');

      return updated;
    } catch (error) {
      logger.error({ error, subscriptionId }, 'Failed to update Stripe subscription');
      throw error;
    }
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(
    subscriptionId: string,
    cancelAtPeriodEnd: boolean = true
  ): Promise<Stripe.Subscription> {
    logger.info({ subscriptionId, cancelAtPeriodEnd }, 'Canceling Stripe subscription');

    try {
      const subscription = await this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: cancelAtPeriodEnd,
      });

      logger.info({ subscriptionId }, 'Stripe subscription canceled');

      return subscription;
    } catch (error) {
      logger.error({ error, subscriptionId }, 'Failed to cancel Stripe subscription');
      throw error;
    }
  }

  /**
   * Resume subscription
   */
  async resumeSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    logger.info({ subscriptionId }, 'Resuming Stripe subscription');

    try {
      const subscription = await this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: false,
      });

      logger.info({ subscriptionId }, 'Stripe subscription resumed');

      return subscription;
    } catch (error) {
      logger.error({ error, subscriptionId }, 'Failed to resume Stripe subscription');
      throw error;
    }
  }

  /**
   * Record usage
   */
  async recordUsage(
    subscriptionItemId: string,
    quantity: number,
    idempotencyKey: string
  ): Promise<Stripe.UsageRecord> {
    logger.info({ subscriptionItemId, quantity }, 'Recording usage');

    try {
      const usageRecord = await this.stripe.subscriptionItems.createUsageRecord(
        subscriptionItemId,
        {
          quantity,
          timestamp: Math.floor(Date.now() / 1000),
          action: 'increment',
        },
        {
          idempotencyKey,
        }
      );

      logger.info({ subscriptionItemId, quantity }, 'Usage recorded');

      return usageRecord;
    } catch (error) {
      logger.error({ error, subscriptionItemId }, 'Failed to record usage');
      throw error;
    }
  }

  /**
   * Get upcoming invoice
   */
  async getUpcomingInvoice(customerId: string): Promise<Stripe.Invoice> {
    logger.info({ customerId }, 'Getting upcoming invoice');

    try {
      const invoice = await this.stripe.invoices.retrieveUpcoming({
        customer: customerId,
      });

      return invoice;
    } catch (error) {
      logger.error({ error, customerId }, 'Failed to get upcoming invoice');
      throw error;
    }
  }

  /**
   * List invoices
   */
  async listInvoices(
    customerId: string,
    limit: number = 10
  ): Promise<Stripe.Invoice[]> {
    logger.info({ customerId, limit }, 'Listing invoices');

    try {
      const invoices = await this.stripe.invoices.list({
        customer: customerId,
        limit,
      });

      return invoices.data;
    } catch (error) {
      logger.error({ error, customerId }, 'Failed to list invoices');
      throw error;
    }
  }

  /**
   * Create payment method
   */
  async createPaymentMethod(
    customerId: string,
    paymentMethodId: string
  ): Promise<Stripe.PaymentMethod> {
    logger.info({ customerId, paymentMethodId }, 'Attaching payment method');

    try {
      const paymentMethod = await this.stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      });

      // Set as default
      await this.stripe.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });

      logger.info({ customerId, paymentMethodId }, 'Payment method attached');

      return paymentMethod;
    } catch (error) {
      logger.error({ error, customerId }, 'Failed to attach payment method');
      throw error;
    }
  }

  /**
   * List payment methods
   */
  async listPaymentMethods(customerId: string): Promise<Stripe.PaymentMethod[]> {
    logger.info({ customerId }, 'Listing payment methods');

    try {
      const paymentMethods = await this.stripe.paymentMethods.list({
        customer: customerId,
        type: 'card',
      });

      return paymentMethods.data;
    } catch (error) {
      logger.error({ error, customerId }, 'Failed to list payment methods');
      throw error;
    }
  }

  /**
   * Create portal session
   */
  async createPortalSession(
    customerId: string,
    returnUrl: string
  ): Promise<Stripe.BillingPortal.Session> {
    logger.info({ customerId }, 'Creating portal session');

    try {
      const session = await this.stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });

      logger.info({ customerId, sessionId: session.id }, 'Portal session created');

      return session;
    } catch (error) {
      logger.error({ error, customerId }, 'Failed to create portal session');
      throw error;
    }
  }

  /**
   * Construct webhook event
   */
  constructWebhookEvent(
    payload: string | Buffer,
    signature: string,
    secret: string
  ): Stripe.Event {
    try {
      return this.stripe.webhooks.constructEvent(payload, signature, secret);
    } catch (error) {
      logger.error({ error }, 'Failed to construct webhook event');
      throw error;
    }
  }

  /**
   * Get price by plan
   */
  getPriceIdByPlan(plan: SubscriptionPlan): string {
    const priceIds: Record<SubscriptionPlan, string> = {
      free: '', // No price for free plan
      pro: process.env.STRIPE_PRO_PRICE_ID || '',
      enterprise: process.env.STRIPE_ENTERPRISE_PRICE_ID || '',
    };

    return priceIds[plan];
  }
}
