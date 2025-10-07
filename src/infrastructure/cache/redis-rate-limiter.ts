/**
 * Redis Rate Limiter
 * Implements token bucket + sliding window algorithms with Lua scripts
 */

import { createClient, type RedisClientType } from 'redis';
import { logger } from '@observability/logger.js';
import { RateLimitExceededError } from '@utils/errors.js';

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  refillRate?: number; // tokens per second for token bucket
  burstSize?: number; // max burst tokens
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfter?: number; // seconds until reset
  penaltyMultiplier?: number;
}

/**
 * Redis Rate Limiter
 * Uses Lua scripts for atomic operations
 */
export class RedisRateLimiter {
  private client: RedisClientType;
  private readonly tokenBucketScript: string;
  private readonly slidingWindowScript: string;
  private readonly hybridScript: string;

  constructor(redisUrl: string) {
    this.client = createClient({ url: redisUrl });
    this.client.on('error', err => logger.error({ err }, 'Redis client error'));

    // Token bucket algorithm Lua script
    this.tokenBucketScript = `
      local key = KEYS[1]
      local capacity = tonumber(ARGV[1])
      local refill_rate = tonumber(ARGV[2])
      local requested = tonumber(ARGV[3])
      local now = tonumber(ARGV[4])
      
      local bucket = redis.call('HMGET', key, 'tokens', 'last_refill')
      local tokens = tonumber(bucket[1]) or capacity
      local last_refill = tonumber(bucket[2]) or now
      
      -- Refill tokens based on time elapsed
      local elapsed = now - last_refill
      local tokens_to_add = elapsed * refill_rate
      tokens = math.min(capacity, tokens + tokens_to_add)
      
      local allowed = 0
      if tokens >= requested then
        tokens = tokens - requested
        allowed = 1
      end
      
      redis.call('HMSET', key, 'tokens', tokens, 'last_refill', now)
      redis.call('EXPIRE', key, 3600)
      
      return {allowed, math.floor(tokens)}
    `;

    // Sliding window algorithm Lua script
    this.slidingWindowScript = `
      local key = KEYS[1]
      local limit = tonumber(ARGV[1])
      local window = tonumber(ARGV[2])
      local now = tonumber(ARGV[3])
      local weight = tonumber(ARGV[4]) or 1
      
      -- Remove old entries outside window
      redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
      
      -- Count current requests
      local current = redis.call('ZCARD', key)
      
      local allowed = 0
      local remaining = limit - current
      
      if current < limit then
        redis.call('ZADD', key, now, now .. ':' .. math.random())
        redis.call('EXPIRE', key, window / 1000 + 1)
        allowed = 1
        remaining = remaining - 1
      end
      
      -- Calculate reset time (oldest entry + window)
      local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
      local reset_at = now
      if #oldest > 0 then
        reset_at = tonumber(oldest[2]) + window
      end
      
      return {allowed, remaining, reset_at}
    `;

    // Hybrid algorithm (combines both for better accuracy)
    this.hybridScript = `
      local key = KEYS[1]
      local limit = tonumber(ARGV[1])
      local window = tonumber(ARGV[2])
      local refill_rate = tonumber(ARGV[3])
      local now = tonumber(ARGV[4])
      local penalty = tonumber(ARGV[5]) or 1
      
      -- Sliding window check
      redis.call('ZREMRANGEBYSCORE', key .. ':window', 0, now - window)
      local current = redis.call('ZCARD', key .. ':window')
      
      -- Apply penalty multiplier
      local effective_limit = math.floor(limit / penalty)
      
      -- Token bucket check
      local bucket = redis.call('HMGET', key .. ':bucket', 'tokens', 'last_refill')
      local tokens = tonumber(bucket[1]) or effective_limit
      local last_refill = tonumber(bucket[2]) or now
      
      local elapsed = now - last_refill
      local tokens_to_add = elapsed * refill_rate
      tokens = math.min(effective_limit, tokens + tokens_to_add)
      
      local allowed = 0
      local remaining = 0
      
      if current < effective_limit and tokens >= 1 then
        tokens = tokens - 1
        redis.call('ZADD', key .. ':window', now, now .. ':' .. math.random())
        redis.call('EXPIRE', key .. ':window', window / 1000 + 10)
        redis.call('HMSET', key .. ':bucket', 'tokens', tokens, 'last_refill', now)
        redis.call('EXPIRE', key .. ':bucket', 3600)
        allowed = 1
        remaining = math.min(effective_limit - current - 1, tokens)
      else
        remaining = math.min(effective_limit - current, tokens)
      end
      
      local oldest = redis.call('ZRANGE', key .. ':window', 0, 0, 'WITHSCORES')
      local reset_at = now + window
      if #oldest > 0 then
        reset_at = tonumber(oldest[2]) + window
      end
      
      return {allowed, remaining, reset_at, penalty}
    `;
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async disconnect(): Promise<void> {
    await this.client.quit();
  }

  /**
   * Check rate limit using hybrid algorithm
   */
  async checkRateLimit(
    identifier: string,
    config: RateLimitConfig,
    penaltyMultiplier = 1,
  ): Promise<RateLimitResult> {
    const key = `ratelimit:${identifier}`;
    const now = Date.now();
    const refillRate = config.refillRate || config.maxRequests / (config.windowMs / 1000);

    try {
      const result = await this.client.eval(this.hybridScript, {
        keys: [key],
        arguments: [
          config.maxRequests.toString(),
          config.windowMs.toString(),
          refillRate.toString(),
          now.toString(),
          penaltyMultiplier.toString(),
        ],
      });

      const [allowed, remaining, resetAt, penalty] = result as number[];

      return {
        allowed: allowed === 1,
        remaining: Math.max(0, remaining),
        resetAt: new Date(resetAt),
        retryAfter: allowed === 0 ? Math.ceil((resetAt - now) / 1000) : undefined,
        penaltyMultiplier: penalty,
      };
    } catch (error) {
      logger.error({ error, identifier }, 'Rate limit check failed');
      // Fail open - allow request if Redis fails
      return {
        allowed: true,
        remaining: config.maxRequests,
        resetAt: new Date(now + config.windowMs),
      };
    }
  }

  /**
   * Get current rate limit status without consuming quota
   */
  async getRateLimitStatus(identifier: string, config: RateLimitConfig): Promise<RateLimitResult> {
    const key = `ratelimit:${identifier}`;
    const now = Date.now();

    try {
      // Check sliding window count
      await this.client.zRemRangeByScore(`${key}:window`, 0, now - config.windowMs);
      const current = await this.client.zCard(`${key}:window`);

      // Check token bucket
      const bucket = await this.client.hGetAll(`${key}:bucket`);
      const tokens = bucket.tokens ? parseInt(bucket.tokens) : config.maxRequests;

      const remaining = Math.min(config.maxRequests - current, tokens);

      // Get oldest entry for reset time
      const oldest = await this.client.zRange(`${key}:window`, 0, 0, { withScores: true });
      let resetAt = now + config.windowMs;
      if (oldest.length > 0 && oldest[0].score) {
        resetAt = oldest[0].score + config.windowMs;
      }

      return {
        allowed: remaining > 0,
        remaining: Math.max(0, remaining),
        resetAt: new Date(resetAt),
      };
    } catch (error) {
      logger.error({ error, identifier }, 'Failed to get rate limit status');
      return {
        allowed: true,
        remaining: config.maxRequests,
        resetAt: new Date(now + config.windowMs),
      };
    }
  }

  /**
   * Increment violation counter for adaptive penalties
   */
  async recordViolation(identifier: string): Promise<number> {
    const key = `ratelimit:violations:${identifier}`;
    const violations = await this.client.incr(key);
    await this.client.expire(key, 3600); // Reset violations after 1 hour
    return violations;
  }

  /**
   * Get violation count
   */
  async getViolationCount(identifier: string): Promise<number> {
    const key = `ratelimit:violations:${identifier}`;
    const count = await this.client.get(key);
    return count ? parseInt(count) : 0;
  }

  /**
   * Reset rate limit for identifier
   */
  async resetRateLimit(identifier: string): Promise<void> {
    const key = `ratelimit:${identifier}`;
    await this.client.del(`${key}:window`, `${key}:bucket`);
  }

  /**
   * Apply shadow ban (silent rate limiting)
   */
  async applyShadowBan(identifier: string, durationSeconds: number): Promise<void> {
    const key = `ratelimit:shadowban:${identifier}`;
    await this.client.setEx(key, durationSeconds, '1');
    logger.warn({ identifier, durationSeconds }, 'Shadow ban applied');
  }

  /**
   * Check if identifier is shadow banned
   */
  async isShadowBanned(identifier: string): Promise<boolean> {
    const key = `ratelimit:shadowban:${identifier}`;
    const result = await this.client.get(key);
    return result === '1';
  }

  /**
   * Record activity for velocity detection
   */
  async recordActivity(identifier: string, activityType: string): Promise<void> {
    const key = `ratelimit:activity:${identifier}:${activityType}`;
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

    // Add to sorted set with timestamp
    await this.client.zAdd(key, { score: now, value: now.toString() });
    // Remove old entries
    await this.client.zRemRangeByScore(key, 0, weekAgo);
    // Set expiration
    await this.client.expire(key, 7 * 24 * 60 * 60 + 3600);
  }

  /**
   * Detect anomalous velocity
   * Returns true if current activity is >10x 7-day average
   */
  async detectAnomalousVelocity(
    identifier: string,
    activityType: string,
  ): Promise<{ isAnomalous: boolean; currentRate: number; averageRate: number }> {
    const key = `ratelimit:activity:${identifier}:${activityType}`;
    const now = Date.now();
    const hourAgo = now - 60 * 60 * 1000;
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

    // Count last hour
    const lastHourCount = await this.client.zCount(key, hourAgo, now);

    // Count last week
    const lastWeekCount = await this.client.zCount(key, weekAgo, now);

    // Calculate rates
    const currentRate = lastHourCount; // requests per hour
    const averageRate = lastWeekCount / (7 * 24); // average requests per hour over week

    const isAnomalous = averageRate > 0 && currentRate > averageRate * 10;

    if (isAnomalous) {
      logger.warn(
        { identifier, activityType, currentRate, averageRate },
        'Anomalous velocity detected',
      );
    }

    return { isAnomalous, currentRate, averageRate };
  }

  /**
   * Track mentions for storm detection
   */
  async trackMention(userId: string, mentionedUserId: string): Promise<number> {
    const key = `ratelimit:mentions:${userId}`;
    const now = Date.now();
    const fiveMinAgo = now - 5 * 60 * 1000;

    await this.client.zAdd(key, { score: now, value: `${now}:${mentionedUserId}` });
    await this.client.zRemRangeByScore(key, 0, fiveMinAgo);
    await this.client.expire(key, 600);

    return await this.client.zCard(key);
  }

  /**
   * Detect mention storm (>20 mentions in 5 minutes)
   */
  async detectMentionStorm(userId: string): Promise<boolean> {
    const key = `ratelimit:mentions:${userId}`;
    const count = await this.client.zCard(key);
    return count > 20;
  }

  /**
   * Cleanup expired rate limit data
   */
  async cleanup(): Promise<void> {
    const pattern = 'ratelimit:*';
    let cursor = 0;
    let deletedCount = 0;

    do {
      const result = await this.client.scan(cursor, {
        MATCH: pattern,
        COUNT: 100,
      });

      cursor = result.cursor;
      const keys = result.keys;

      for (const key of keys) {
        const ttl = await this.client.ttl(key);
        if (ttl === -1) {
          // No TTL set, delete stale data
          await this.client.del(key);
          deletedCount++;
        }
      }
    } while (cursor !== 0);

    logger.info({ deletedCount }, 'Rate limit cleanup completed');
  }
}
