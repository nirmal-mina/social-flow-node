import Redis from 'ioredis';

import { config } from '@config/index.js';
import type { CacheService } from '@domain/repositories/index.js';
import { logger } from '@observability/logger.js';
import { metricsService } from '@observability/metrics.js';

/**
 * ElastiCache Redis Cache Service
 * Provides high-performance caching with automatic serialization
 */
export class RedisCacheService implements CacheService {
  private readonly client: Redis;
  private readonly defaultTtl: number;

  constructor() {
  const endpoint = config.redis.endpoint || 'localhost:6379';
  const [host, port] = endpoint.split(':');

    this.client = new Redis({
      host,
      port: Number(port) || 6379,
      password: config.redis.password,
      tls: config.redis.tlsEnabled ? {} : undefined,
  retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    });

    this.defaultTtl = config.redis.cacheTtl;

    this.client.on('connect', () => {
      logger.info('Redis client connected');
    });

  this.client.on('error', (error: unknown) => {
      logger.error({ error }, 'Redis client error');
    });

    this.client.on('ready', () => {
      logger.info('Redis client ready');
    });
  }

  async get<T>(key: string): Promise<T | null> {
    const start = Date.now();
    try {
      const value = await this.client.get(key);
      const hit = value !== null;

      await metricsService.recordCacheOperation(hit, 'Get');

      if (!value) return null;

      return JSON.parse(value) as T;
    } catch (error) {
      logger.error({ error, key }, 'Failed to get from cache');
      await metricsService.recordCacheOperation(false, 'Get');
      return null;
    } finally {
      await metricsService.recordLatency('Cache.Get', Date.now() - start);
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    const start = Date.now();
    try {
      const serialized = JSON.stringify(value);
      const ttlSeconds = ttl || this.defaultTtl;

      if (ttlSeconds > 0) {
        await this.client.setex(key, ttlSeconds, serialized);
      } else {
        await this.client.set(key, serialized);
      }

      await metricsService.putMetric('Cache.Set', 1, 'Count');
    } catch (error) {
      logger.error({ error, key }, 'Failed to set cache');
      throw error;
    } finally {
      await metricsService.recordLatency('Cache.Set', Date.now() - start);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.del(key);
      await metricsService.putMetric('Cache.Delete', 1, 'Count');
    } catch (error) {
      logger.error({ error, key }, 'Failed to delete from cache');
      throw error;
    }
  }

  async deletePattern(pattern: string): Promise<void> {
    try {
      const stream = this.client.scanStream({
        match: pattern,
        count: 100,
      });

      const keys: string[] = [];
      stream.on('data', (resultKeys: string[]) => {
        keys.push(...resultKeys);
      });

      await new Promise<void>((resolve, reject) => {
        stream.on('end', () => resolve());
        stream.on('error', reject);
      });

      if (keys.length > 0) {
        // Delete in batches of 1000
        for (let i = 0; i < keys.length; i += 1000) {
          const batch = keys.slice(i, i + 1000);
          await this.client.del(...batch);
        }

        await metricsService.putMetric('Cache.DeletePattern', keys.length, 'Count');
        logger.info({ pattern, count: keys.length }, 'Deleted keys by pattern');
      }
    } catch (error) {
      logger.error({ error, pattern }, 'Failed to delete pattern');
      throw error;
    }
  }

  async increment(key: string, delta = 1): Promise<number> {
    try {
      const result = await this.client.incrby(key, delta);
      await metricsService.putMetric('Cache.Increment', 1, 'Count');
      return result;
    } catch (error) {
      logger.error({ error, key, delta }, 'Failed to increment');
      throw error;
    }
  }

  async decrement(key: string, delta = 1): Promise<number> {
    try {
      const result = await this.client.decrby(key, delta);
      await metricsService.putMetric('Cache.Decrement', 1, 'Count');
      return result;
    } catch (error) {
      logger.error({ error, key, delta }, 'Failed to decrement');
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error({ error, key }, 'Failed to check existence');
      throw error;
    }
  }

  /**
   * Get multiple keys at once
   */
  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    if (keys.length === 0) return [];

    try {
      const values = await this.client.mget(...keys);
  return values.map((value: string | null) => (value ? (JSON.parse(value) as T) : null));
    } catch (error) {
      logger.error({ error, keyCount: keys.length }, 'Failed to mget');
      throw error;
    }
  }

  /**
   * Set multiple keys at once
   */
  async mset<T>(entries: Array<{ key: string; value: T; ttl?: number }>): Promise<void> {
    if (entries.length === 0) return;

    try {
      const pipeline = this.client.pipeline();

      for (const { key, value, ttl } of entries) {
        const serialized = JSON.stringify(value);
        const ttlSeconds = ttl || this.defaultTtl;

        if (ttlSeconds > 0) {
          pipeline.setex(key, ttlSeconds, serialized);
        } else {
          pipeline.set(key, serialized);
        }
      }

      await pipeline.exec();
      await metricsService.putMetric('Cache.MSet', entries.length, 'Count');
    } catch (error) {
      logger.error({ error, entryCount: entries.length }, 'Failed to mset');
      throw error;
    }
  }

  /**
   * Cache warming helper
   */
  async warmCache<T>(key: string, fetchFn: () => Promise<T>, ttl?: number): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached) return cached;

    const fresh = await fetchFn();
    await this.set(key, fresh, ttl);
    return fresh;
  }

  /**
   * Graceful shutdown
   */
  async disconnect(): Promise<void> {
    await this.client.quit();
    logger.info('Redis client disconnected');
  }
}

export const redisCacheService = new RedisCacheService();
