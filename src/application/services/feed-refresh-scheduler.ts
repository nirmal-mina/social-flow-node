/**
 * Feed Refresh Scheduler
 * Pre-generates feeds for active users to reduce latency
 */

import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';
import { GenerateFeedUseCase } from './generate-feed.js';

export interface FeedRefreshConfig {
  enabled: boolean;
  interval: number; // seconds
  batchSize: number;
  activeUserThreshold: number; // hours since last activity
}

/**
 * Feed Refresh Scheduler
 * Background job that pre-generates feeds for active users
 */
export class FeedRefreshScheduler {
  private testMode = false;
  private intervalId?: NodeJS.Timeout;
  private isRunning = false;

  constructor(
    private readonly generateFeedUseCase: GenerateFeedUseCase,
    private readonly cache: CacheService,
    private readonly config: FeedRefreshConfig,
  ) {}

  /**
   * Start the scheduler
   */
  start(): void {
    if (this.isRunning) {
      logger.warn('Feed refresh scheduler already running');
      return;
    }

    if (!this.config.enabled) {
      logger.info('Feed refresh scheduler disabled');
      return;
    }

    logger.info({ 
      interval: this.config.interval,
      batchSize: this.config.batchSize,
    }, 'Starting feed refresh scheduler');

    this.isRunning = true;

    // Run immediately on start
    this.refreshFeeds().catch(error => {
      logger.error({ error }, 'Initial feed refresh failed');
    });

    // Only schedule interval if not in test mode
    if (!this.testMode) {
      this.intervalId = setInterval(() => {
        this.refreshFeeds().catch(error => {
          logger.error({ error }, 'Scheduled feed refresh failed');
        });
      }, this.config.interval * 1000);
    }
  }

  /**
   * Stop the scheduler
   */
  stop(): void {
    if (!this.isRunning) {
      return;
    }

    logger.info('Stopping feed refresh scheduler');

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }

    this.isRunning = false;
  }

  /**
   * Refresh feeds for active users
   */
  private async refreshFeeds(): Promise<void> {
    const startTime = Date.now();
    
    logger.info('Starting feed refresh cycle');

    try {
      // Get list of active users
      const activeUsers = await this.getActiveUsers();

      if (activeUsers.length === 0) {
        logger.info('No active users to refresh feeds for');
        return;
      }

      logger.info({ userCount: activeUsers.length }, 'Refreshing feeds for active users');

      // Process in batches to avoid overwhelming the system
      const batches = this.createBatches(activeUsers, this.config.batchSize);
      
      let refreshed = 0;
      let errors = 0;

      for (const batch of batches) {
        const results = await Promise.allSettled(
          batch.map(userId => this.refreshUserFeed(userId))
        );

        for (const result of results) {
          if (result.status === 'fulfilled') {
            refreshed++;
          } else {
            errors++;
            logger.error({ error: result.reason }, 'Failed to refresh user feed');
          }
        }
      }

      const duration = Date.now() - startTime;

      logger.info({
        refreshed,
        errors,
        duration,
        usersPerSecond: Math.round((refreshed / duration) * 1000),
      }, 'Feed refresh cycle completed');

      // Track metrics
      await this.trackMetrics({
        refreshed,
        errors,
        duration,
      });
    } catch (error) {
      logger.error({ error }, 'Feed refresh cycle failed');
    }
  }

  /**
   * Refresh feed for a single user
   */
  private async refreshUserFeed(userId: string): Promise<void> {
    try {
      // Clear existing cache
      const cacheKey = `feed:${userId}:initial`;
      await this.cache.delete(cacheKey);

      // Generate fresh feed
      await this.generateFeedUseCase.execute({
        userId,
        limit: 20,
      });

      logger.debug({ userId }, 'User feed refreshed');
    } catch (error) {
      logger.error({ error, userId }, 'Failed to refresh user feed');
      throw error;
    }
  }

  /**
   * Get list of active users
   */
  private async getActiveUsers(): Promise<string[]> {
    try {
      // Get users active within threshold
      const key = 'active_users';
      const users = await this.cache.get<string[]>(key);

      if (!users || users.length === 0) {
        // In production, query from database:
        // - Users with last_active_at within activeUserThreshold
        // - Order by activity level
        // - Prioritize high-value users (premium subscribers, high engagement)
        return [];
      }

      return users;
    } catch (error) {
      logger.error({ error }, 'Failed to get active users');
      return [];
    }
  }

  /**
   * Create batches from array
   */
  private createBatches<T>(items: T[], batchSize: number): T[][] {
    const batches: T[][] = [];

    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }

    return batches;
  }

  /**
   * Track metrics for monitoring
   */
  private async trackMetrics(metrics: {
    refreshed: number;
    errors: number;
    duration: number;
  }): Promise<void> {
    try {
      // Store metrics in cache for dashboard
      const key = 'feed_refresh:metrics';
      const existing = await this.cache.get<any[]>(key) || [];

      existing.push({
        ...metrics,
        timestamp: new Date(),
      });

      // Keep last 100 runs
      const trimmed = existing.slice(-100);

      await this.cache.set(key, trimmed, 24 * 3600); // 24 hour TTL
    } catch (error) {
      logger.error({ error }, 'Failed to track metrics');
    }
  }

  /**
   * Get scheduler status
   */
  getStatus(): {
    isRunning: boolean;
    config: FeedRefreshConfig;
  } {
    return {
      isRunning: this.isRunning,
      config: this.config,
    };
  }

  /**
   * Trigger immediate refresh (manual trigger)
   */
  async triggerRefresh(): Promise<void> {
    if (!this.isRunning) {
      throw new Error('Scheduler not running');
    }

    logger.info('Manual feed refresh triggered');
    await this.refreshFeeds();
  }
}

/**
 * Create scheduler with default configuration
 */
export function createFeedRefreshScheduler(
  generateFeedUseCase: GenerateFeedUseCase,
  cache: CacheService,
  config?: Partial<FeedRefreshConfig>,
): FeedRefreshScheduler {
  const defaultConfig: FeedRefreshConfig = {
    enabled: true,
    interval: 900, // 15 minutes
    batchSize: 50, // Process 50 users at a time
    activeUserThreshold: 24, // Users active in last 24 hours
  };

  return new FeedRefreshScheduler(
    generateFeedUseCase,
    cache,
    { ...defaultConfig, ...config },
  );
}
