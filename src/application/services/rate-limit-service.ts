/**
 * Rate Limit Service
 * Business logic for rate limiting with context-specific rules
 */

import { RedisRateLimiter, type RateLimitConfig, type RateLimitResult } from '@infrastructure/cache/redis-rate-limiter.js';
import { logger } from '@observability/logger.js';
import { RateLimitExceededError } from '@utils/errors.js';

export type RateLimitContext =
  | 'auth:login'
  | 'auth:register'
  | 'auth:password-reset'
  | 'post:create'
  | 'post:update'
  | 'post:delete'
  | 'comment:create'
  | 'comment:update'
  | 'reaction:add'
  | 'reaction:remove'
  | 'follow:request'
  | 'follow:accept'
  | 'search:query'
  | 'search:users'
  | 'upload:init'
  | 'upload:finalize'
  | 'livestream:start'
  | 'livestream:chat'
  | 'message:send'
  | 'report:submit'
  | 'api:general';

export interface RateLimitCheckParams {
  context: RateLimitContext;
  identifier: string; // userId, IP, or combination
  userId?: string;
  accountAge?: number; // days since account creation
  isPremiumUser?: boolean;
  customConfig?: Partial<RateLimitConfig>;
}

/**
 * Rate Limit Service
 * Manages context-specific rate limits with adaptive penalties
 */
export class RateLimitService {
  private readonly limiter: RedisRateLimiter;

  // Base rate limit configurations by context
  private readonly baseConfigs: Record<RateLimitContext, RateLimitConfig> = {
    'auth:login': {
      maxRequests: 5,
      windowMs: 60 * 1000, // 1 minute
      refillRate: 5 / 60, // 5 per minute
    },
    'auth:register': {
      maxRequests: 3,
      windowMs: 60 * 60 * 1000, // 1 hour
      refillRate: 3 / 3600,
    },
    'auth:password-reset': {
      maxRequests: 3,
      windowMs: 60 * 60 * 1000, // 1 hour
      refillRate: 3 / 3600,
    },
    'post:create': {
      maxRequests: 10,
      windowMs: 60 * 60 * 1000, // 1 hour
      refillRate: 10 / 3600,
    },
    'post:update': {
      maxRequests: 20,
      windowMs: 60 * 60 * 1000,
      refillRate: 20 / 3600,
    },
    'post:delete': {
      maxRequests: 15,
      windowMs: 60 * 60 * 1000,
      refillRate: 15 / 3600,
    },
    'comment:create': {
      maxRequests: 30,
      windowMs: 60 * 60 * 1000,
      refillRate: 30 / 3600,
    },
    'comment:update': {
      maxRequests: 40,
      windowMs: 60 * 60 * 1000,
      refillRate: 40 / 3600,
    },
    'reaction:add': {
      maxRequests: 100,
      windowMs: 60 * 60 * 1000,
      refillRate: 100 / 3600,
    },
    'reaction:remove': {
      maxRequests: 100,
      windowMs: 60 * 60 * 1000,
      refillRate: 100 / 3600,
    },
    'follow:request': {
      maxRequests: 50,
      windowMs: 60 * 60 * 1000,
      refillRate: 50 / 3600,
    },
    'follow:accept': {
      maxRequests: 100,
      windowMs: 60 * 60 * 1000,
      refillRate: 100 / 3600,
    },
    'search:query': {
      maxRequests: 30,
      windowMs: 60 * 1000, // 1 minute
      refillRate: 30 / 60,
    },
    'search:users': {
      maxRequests: 20,
      windowMs: 60 * 1000,
      refillRate: 20 / 60,
    },
    'upload:init': {
      maxRequests: 10,
      windowMs: 60 * 60 * 1000,
      refillRate: 10 / 3600,
    },
    'upload:finalize': {
      maxRequests: 15,
      windowMs: 60 * 60 * 1000,
      refillRate: 15 / 3600,
    },
    'livestream:start': {
      maxRequests: 3,
      windowMs: 24 * 60 * 60 * 1000, // 1 day
      refillRate: 3 / 86400,
    },
    'livestream:chat': {
      maxRequests: 50,
      windowMs: 60 * 1000, // 1 minute
      refillRate: 50 / 60,
    },
    'message:send': {
      maxRequests: 30,
      windowMs: 60 * 1000,
      refillRate: 30 / 60,
    },
    'report:submit': {
      maxRequests: 5,
      windowMs: 60 * 60 * 1000,
      refillRate: 5 / 3600,
    },
    'api:general': {
      maxRequests: 100,
      windowMs: 60 * 1000,
      refillRate: 100 / 60,
    },
  };

  constructor(redisUrl: string) {
    this.limiter = new RedisRateLimiter(redisUrl);
  }

  async connect(): Promise<void> {
    await this.limiter.connect();
  }

  async disconnect(): Promise<void> {
    await this.limiter.disconnect();
  }

  /**
   * Check if request is allowed under rate limit
   */
  async checkLimit(params: RateLimitCheckParams): Promise<RateLimitResult> {
    const { context, identifier, userId, accountAge, isPremiumUser = false, customConfig } = params;

    // Get base config
    let config = { ...this.baseConfigs[context] };

    // Apply custom config overrides
    if (customConfig) {
      config = { ...config, ...customConfig };
    }

    // Apply dynamic adjustments
    config = this.applyDynamicAdjustments(config, { accountAge, isPremiumUser });

    // Check for shadow ban
    if (userId) {
      const isShadowBanned = await this.limiter.isShadowBanned(userId);
      if (isShadowBanned) {
        logger.warn({ userId, context }, 'Shadow banned user detected');
        // Return success but actually rate limit severely
        return {
          allowed: false,
          remaining: 0,
          resetAt: new Date(Date.now() + 60 * 60 * 1000),
          retryAfter: 3600,
        };
      }
    }

    // Get violation count for adaptive penalties
    const violations = userId ? await this.limiter.getViolationCount(userId) : 0;
    const penaltyMultiplier = this.calculatePenalty(violations);

    // Check rate limit
    const result = await this.limiter.checkRateLimit(identifier, config, penaltyMultiplier);

    // Record violation if exceeded
    if (!result.allowed && userId) {
      const newViolations = await this.limiter.recordViolation(userId);
      
      // Apply shadow ban after 5 violations
      if (newViolations >= 5) {
        await this.limiter.applyShadowBan(userId, 24 * 60 * 60); // 24 hours
        logger.warn({ userId, violations: newViolations }, 'Shadow ban applied due to violations');
      }
    }

    // Check for anomalous velocity if userId provided
    if (userId && result.allowed) {
      await this.limiter.recordActivity(userId, context);
      const velocity = await this.limiter.detectAnomalousVelocity(userId, context);
      
      if (velocity.isAnomalous) {
        logger.warn({ userId, context, velocity }, 'Anomalous velocity detected');
        // Don't block but flag for review
      }
    }

    // Check mention storm for post/comment creation
    if (userId && (context === 'post:create' || context === 'comment:create')) {
      const isMentionStorm = await this.limiter.detectMentionStorm(userId);
      if (isMentionStorm) {
        logger.warn({ userId, context }, 'Mention storm detected');
        // Trigger review but don't block
      }
    }

    return result;
  }

  /**
   * Enforce rate limit - throw error if exceeded
   */
  async enforceLimit(params: RateLimitCheckParams): Promise<void> {
    const result = await this.checkLimit(params);

    if (!result.allowed) {
      throw new RateLimitExceededError(
        `Rate limit exceeded for ${params.context}. Try again in ${result.retryAfter} seconds.`,
        {
          context: params.context,
          resetAt: result.resetAt,
          retryAfter: result.retryAfter,
          remaining: result.remaining,
        },
      );
    }
  }

  /**
   * Get current rate limit status without consuming quota
   */
  async getStatus(context: RateLimitContext, identifier: string): Promise<RateLimitResult> {
    const config = this.baseConfigs[context];
    return await this.limiter.getRateLimitStatus(identifier, config);
  }

  /**
   * Track mention for storm detection
   */
  async trackMention(userId: string, mentionedUserId: string): Promise<void> {
    const count = await this.limiter.trackMention(userId, mentionedUserId);
    
    if (count > 20) {
      logger.warn({ userId, mentionCount: count }, 'Potential mention storm');
    }
  }

  /**
   * Apply dynamic rate limit adjustments
   */
  private applyDynamicAdjustments(
    config: RateLimitConfig,
    params: { accountAge?: number; isPremiumUser?: boolean },
  ): RateLimitConfig {
    const { accountAge, isPremiumUser } = params;
    const adjusted = { ...config };

    // Premium users get 2x limits
    if (isPremiumUser) {
      adjusted.maxRequests *= 2;
      if (adjusted.refillRate) {
        adjusted.refillRate *= 2;
      }
    }

    // New accounts (< 7 days) get stricter limits
    if (accountAge !== undefined && accountAge < 7) {
      const ageFactor = Math.max(0.3, accountAge / 7); // 30% to 100% based on age
      adjusted.maxRequests = Math.ceil(adjusted.maxRequests * ageFactor);
      if (adjusted.refillRate) {
        adjusted.refillRate *= ageFactor;
      }
    }

    // Very new accounts (< 1 day) get even stricter limits
    if (accountAge !== undefined && accountAge < 1) {
      adjusted.maxRequests = Math.max(1, Math.ceil(adjusted.maxRequests * 0.5));
      if (adjusted.refillRate) {
        adjusted.refillRate *= 0.5;
      }
    }

    return adjusted;
  }

  /**
   * Calculate penalty multiplier based on violations
   */
  private calculatePenalty(violations: number): number {
    if (violations === 0) return 1;
    if (violations === 1) return 2; // 2x slower
    if (violations === 2) return 4; // 4x slower
    return 10; // Severe penalty
  }

  /**
   * Reset rate limit for identifier
   */
  async resetLimit(identifier: string): Promise<void> {
    await this.limiter.resetRateLimit(identifier);
    logger.info({ identifier }, 'Rate limit reset');
  }

  /**
   * Apply shadow ban to user
   */
  async shadowBanUser(userId: string, durationSeconds: number): Promise<void> {
    await this.limiter.applyShadowBan(userId, durationSeconds);
    logger.warn({ userId, durationSeconds }, 'Shadow ban applied manually');
  }

  /**
   * Check if user is shadow banned
   */
  async isUserShadowBanned(userId: string): Promise<boolean> {
    return await this.limiter.isShadowBanned(userId);
  }

  /**
   * Get violation count for user
   */
  async getViolationCount(userId: string): Promise<number> {
    return await this.limiter.getViolationCount(userId);
  }

  /**
   * Periodic cleanup of expired data
   */
  async cleanup(): Promise<void> {
    await this.limiter.cleanup();
  }
}
