/**
 * Usage Tracking Service
 * Track and meter subscription usage
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import type { Subscription, UsageRecord } from '@domain/entities/subscription.js';
import { StripeService } from '@infrastructure/billing/stripe-service.js';

export type UsageMetric = 'videos' | 'storage' | 'livestreams' | 'api_calls';

export interface TrackUsageRequest {
  userId: string;
  metric: UsageMetric;
  quantity: number;
}

export interface UsageSummary {
  metric: UsageMetric;
  used: number;
  limit: number;
  percentage: number;
  remaining: number;
}

/**
 * Usage Tracking Service
 */
export class UsageTrackingService {
  constructor(
    private readonly stripeService: StripeService,
    private readonly cache: CacheService,
  ) {}

  /**
   * Track usage
   */
  async trackUsage(request: TrackUsageRequest): Promise<void> {
    const { userId, metric, quantity } = request;

    logger.info({ userId, metric, quantity }, 'Tracking usage');

    try {
      // Get subscription
      const subscription = await this.getSubscription(userId);

      if (!subscription) {
        throw new Error('No subscription found');
      }

      // Check if limit exceeded
      const currentUsage = await this.getUsage(userId, metric);
      const limit = this.getLimit(subscription, metric);

      if (limit !== -1 && currentUsage + quantity > limit) {
        throw new Error(`Usage limit exceeded for ${metric}: ${currentUsage + quantity}/${limit}`);
      }

      // Record usage
      const usageRecord: UsageRecord = {
        id: this.generateId(),
        userId,
        subscriptionId: subscription.id,
        metric,
        quantity,
        timestamp: new Date(),
        idempotencyKey: this.generateIdempotencyKey(userId, metric),
      };

      // Store usage record
      await this.storeUsageRecord(usageRecord);

      // Update current usage
      await this.incrementUsage(userId, metric, quantity);

      // Report to Stripe if metered billing
      if (subscription.stripeSubscriptionId && this.isMeteredMetric(metric)) {
        // TODO: Get subscription item ID for metered billing
        // await this.stripeService.recordUsage(
        //   subscriptionItemId,
        //   quantity,
        //   usageRecord.idempotencyKey
        // );
      }

      logger.info({ userId, metric, quantity }, 'Usage tracked');
    } catch (error) {
      logger.error({ error, userId, metric }, 'Failed to track usage');
      throw error;
    }
  }

  /**
   * Get usage summary
   */
  async getUsageSummary(userId: string): Promise<UsageSummary[]> {
    logger.info({ userId }, 'Getting usage summary');

    try {
      const subscription = await this.getSubscription(userId);

      if (!subscription) {
        throw new Error('No subscription found');
      }

      const metrics: UsageMetric[] = ['videos', 'storage', 'livestreams', 'api_calls'];
      const summaries: UsageSummary[] = [];

      for (const metric of metrics) {
        const used = await this.getUsage(userId, metric);
        const limit = this.getLimit(subscription, metric);
        const percentage = limit === -1 ? 0 : (used / limit) * 100;
        const remaining = limit === -1 ? -1 : Math.max(0, limit - used);

        summaries.push({
          metric,
          used,
          limit,
          percentage: Math.min(100, percentage),
          remaining,
        });
      }

      return summaries;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to get usage summary');
      throw error;
    }
  }

  /**
   * Check if usage allowed
   */
  async checkUsageAllowed(
    userId: string,
    metric: UsageMetric,
    quantity: number = 1
  ): Promise<boolean> {
    try {
      const subscription = await this.getSubscription(userId);

      if (!subscription) {
        return false;
      }

      const currentUsage = await this.getUsage(userId, metric);
      const limit = this.getLimit(subscription, metric);

      // Unlimited
      if (limit === -1) {
        return true;
      }

      return currentUsage + quantity <= limit;
    } catch (error) {
      logger.error({ error, userId, metric }, 'Failed to check usage');
      return false;
    }
  }

  /**
   * Reset monthly usage
   */
  async resetMonthlyUsage(userId: string): Promise<void> {
    logger.info({ userId }, 'Resetting monthly usage');

    const metrics: UsageMetric[] = ['videos', 'livestreams', 'api_calls'];

    for (const metric of metrics) {
      const key = `usage:${userId}:${metric}`;
      await this.cache.delete(key);
    }

    logger.info({ userId }, 'Monthly usage reset');
  }

  /**
   * Get current usage
   */
  private async getUsage(userId: string, metric: UsageMetric): Promise<number> {
    const key = `usage:${userId}:${metric}`;
    const usage = await this.cache.get<number>(key);
    return usage || 0;
  }

  /**
   * Increment usage
   */
  private async incrementUsage(
    userId: string,
    metric: UsageMetric,
    quantity: number
  ): Promise<void> {
    const key = `usage:${userId}:${metric}`;
    const current = await this.getUsage(userId, metric);
    
    // Store with 32-day TTL (1 month + buffer)
    await this.cache.set(key, current + quantity, 86400 * 32);
  }

  /**
   * Get limit for metric
   */
  private getLimit(subscription: Subscription, metric: UsageMetric): number {
    const { limits } = subscription;

    switch (metric) {
      case 'videos':
        return limits.maxVideosPerMonth;
      case 'storage':
        return limits.maxStorageGB;
      case 'livestreams':
        return limits.maxLivestreamsPerMonth;
      case 'api_calls':
        return limits.apiCallsPerMinute;
      default:
        return -1;
    }
  }

  /**
   * Check if metric is metered
   */
  private isMeteredMetric(metric: UsageMetric): boolean {
    // Define which metrics are metered for billing
    return ['storage', 'api_calls'].includes(metric);
  }

  /**
   * Get subscription
   */
  private async getSubscription(userId: string): Promise<Subscription | null> {
    const key = `subscription:${userId}`;
    return this.cache.get<Subscription>(key);
  }

  /**
   * Store usage record
   */
  private async storeUsageRecord(record: UsageRecord): Promise<void> {
    const key = `usage_record:${record.id}`;
    await this.cache.set(key, record, 86400 * 90); // 90 days
  }

  /**
   * Generate idempotency key
   */
  private generateIdempotencyKey(userId: string, metric: UsageMetric): string {
    const timestamp = Math.floor(Date.now() / 1000);
    return `${userId}_${metric}_${timestamp}`;
  }

  /**
   * Generate ID
   */
  private generateId(): string {
    return `usage_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
