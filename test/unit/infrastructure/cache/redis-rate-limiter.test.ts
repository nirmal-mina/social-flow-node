import { RedisRateLimiter, RateLimitConfig } from '../../../../src/infrastructure/cache/redis-rate-limiter.js';
import { RateLimitExceededError } from '../../../../src/utils/errors.js';
import { logger } from '../../../../src/observability/logger.js';

jest.mock('../../../../src/observability/logger.js', () => ({
  logger: {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
  },
}));

// In-memory fake Redis client implementing just the pieces we need
const makeFakeRedis = () => {
  type ZEntry = { score: number; value: string };
  const hashes = new Map<string, Record<string,string>>();
  const strings = new Map<string, string>();
  const sortedSets = new Map<string, ZEntry[]>();
  const expirations = new Map<string, number>(); // key -> epoch ms

  const pruneExpired = (key: string) => {
    const exp = expirations.get(key);
    if (exp && Date.now() > exp) {
      expirations.delete(key);
      strings.delete(key);
      hashes.delete(key);
      sortedSets.delete(key);
    }
  };

  const client: any = {
    // Connection
    connect: jest.fn().mockResolvedValue(undefined),
    quit: jest.fn().mockResolvedValue(undefined),
    on: jest.fn(),

    // Basic KV
    get: jest.fn(async (key: string) => { pruneExpired(key); return strings.get(key); }),
    setEx: jest.fn(async (key: string, seconds: number, value: string) => {
      strings.set(key, value);
      expirations.set(key, Date.now() + seconds * 1000);
    }),
    incr: jest.fn(async (key: string) => {
      pruneExpired(key);
      const current = parseInt(strings.get(key) || '0');
      const next = current + 1;
      strings.set(key, String(next));
      return next;
    }),
    expire: jest.fn(async (key: string, seconds: number) => {
      expirations.set(key, Date.now() + seconds * 1000);
    }),
    ttl: jest.fn(async (key: string) => {
      pruneExpired(key);
      const exp = expirations.get(key);
      if (!exp) return -1; // TTL not set
      return Math.floor((exp - Date.now()) / 1000);
    }),
    del: jest.fn(async (...keys: string[]) => {
      let count = 0;
      for (const key of keys) {
        if (strings.delete(key) || hashes.delete(key) || sortedSets.delete(key)) count++;
        expirations.delete(key);
      }
      return count;
    }),

    // Hash
    hGetAll: jest.fn(async (key: string) => (hashes.get(key) || {})),
    hmSet: jest.fn(async (key: string, data: Record<string,string>) => {
      hashes.set(key, { ...(hashes.get(key) || {}), ...data });
    }),

    // Sorted sets
    zAdd: jest.fn(async (key: string, entry: { score: number; value: string }) => {
      const arr = sortedSets.get(key) || [];
      arr.push({ score: entry.score, value: entry.value });
      arr.sort((a,b) => a.score - b.score);
      sortedSets.set(key, arr);
    }),
    zRemRangeByScore: jest.fn(async (key: string, min: number, max: number) => {
      const arr = sortedSets.get(key) || [];
      const filtered = arr.filter(e => e.score < min || e.score > max);
      sortedSets.set(key, filtered);
    }),
    zCard: jest.fn(async (key: string) => (sortedSets.get(key) || []).length),
    zRange: jest.fn(async (key: string, start: number, stop: number, opts?: any) => {
      const arr = sortedSets.get(key) || [];
      const slice = arr.slice(start, stop + 1).map(e => opts?.withScores ? { value: e.value, score: e.score } : e.value);
      return slice;
    }),
    zCount: jest.fn(async (key: string, min: number, max: number) => {
      const arr = sortedSets.get(key) || [];
      return arr.filter(e => e.score >= min && e.score <= max).length;
    }),

    // Scan (very naive implementation)
    scan: jest.fn(async (_cursor: number, opts: { MATCH: string; COUNT: number }) => {
      const pattern = opts.MATCH.replace('*','');
      const keys = [ ...strings.keys(), ...hashes.keys(), ...sortedSets.keys() ]
        .filter(k => k.startsWith(pattern));
      return { cursor: 0, keys };
    }),

    // Eval – stubbed and configurable per test
    eval: jest.fn(async (_script: string, { keys, arguments: args }: any) => {
      // Default simulate allowed request with remaining tokens
      // args: [maxRequests, windowMs, refillRate, now, penalty]
      const maxRequests = parseInt(args[0]);
      return [1, maxRequests - 1, Date.now() + 1000, parseInt(args[4])];
    }),
  };
  return client;
};

// We provide a manual stub module under node_modules/redis, so no jest.mock needed here.

// Helper to advance fake time (using jest.setSystemTime)
const advanceMs = (ms: number) => {
  const current = Date.now();
  jest.setSystemTime(new Date(current + ms));
};

beforeAll(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2025-01-01T00:00:00.000Z'));
});

afterAll(() => {
  jest.useRealTimers();
});

describe('RedisRateLimiter', () => {
  const config: RateLimitConfig = { maxRequests: 5, windowMs: 60_000, refillRate: 5 / 60 };
  let limiter: RedisRateLimiter;
  let redisModule: any;

  beforeEach(async () => {
    jest.clearAllMocks();
  redisModule = require('redis');
  limiter = new RedisRateLimiter('redis://localhost:6379');
    await limiter.connect();
  });

  afterEach(async () => {
    await limiter.disconnect();
  });

  it('allows a request when tokens available (checkRateLimit)', async () => {
    const result = await limiter.checkRateLimit('user:1', config, 1);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
    expect(result.retryAfter).toBeUndefined();
  });

  it('denies a request when eval returns not allowed', async () => {
  // Patch the internal client's eval for this test
  (limiter as any).client.eval.mockResolvedValueOnce([0, 0, Date.now() + 5000, 2]);
  const result = await limiter.checkRateLimit('user:blocked', config, 2);
    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBeGreaterThan(0);
    expect(result.penaltyMultiplier).toBe(2);
  });

  it('fails open when eval throws', async () => {
  (limiter as any).client.eval.mockRejectedValueOnce(new Error('redis down'));
  const result = await limiter.checkRateLimit('user:failopen', config, 1);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(config.maxRequests);
  });

  it('records and retrieves violations', async () => {
    const v1 = await limiter.recordViolation('user:viol');
    const v2 = await limiter.recordViolation('user:viol');
    expect(v1).toBe(1);
    expect(v2).toBe(2);
    const count = await limiter.getViolationCount('user:viol');
    expect(count).toBe(2);
  });

  it('applies and detects shadow ban', async () => {
    await limiter.applyShadowBan('user:shadow', 60);
    const banned = await limiter.isShadowBanned('user:shadow');
    expect(banned).toBe(true);
  });

  it('records activity and detects anomalous velocity', async () => {
    // Simulate historical low activity
    for (let d = 7; d >= 2; d--) {
      const past = Date.now() - d * 24 * 60 * 60 * 1000;
      jest.setSystemTime(new Date(past));
      await limiter.recordActivity('user:act', 'post:create');
    }
    // Return to now and simulate burst
    jest.setSystemTime(new Date('2025-01-01T00:00:00.000Z'));
    for (let i = 0; i < 50; i++) {
      await limiter.recordActivity('user:act', 'post:create');
    }
    const velocity = await limiter.detectAnomalousVelocity('user:act', 'post:create');
    expect(velocity.isAnomalous).toBe(true);
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'user:act' }), expect.any(String));
  });

  it('tracks mentions and detects mention storm', async () => {
    for (let i = 0; i < 22; i++) {
      await limiter.trackMention('user:mentions', `target${i}`);
    }
    const storm = await limiter.detectMentionStorm('user:mentions');
    expect(storm).toBe(true);
  });

  it('returns rate limit status correctly', async () => {
    // Consume some quota via direct window manipulation
    await limiter.checkRateLimit('user:status', config, 1);
    const status = await limiter.getRateLimitStatus('user:status', config);
    expect(status.remaining).toBeGreaterThanOrEqual(0);
    expect(status.resetAt).toBeInstanceOf(Date);
  });

  it('falls back in getRateLimitStatus when redis errors', async () => {
  const client = (limiter as any).client;
  client.zRemRangeByScore.mockRejectedValueOnce(new Error('fail status'));
    const status = await limiter.getRateLimitStatus('user:error', config);
    expect(status.allowed).toBe(true);
    expect(status.remaining).toBe(config.maxRequests);
  });

  it('cleanup removes keys without TTL', async () => {
  const client = (limiter as any).client;
  // Create a key without TTL by direct internal mutation
  client.zAdd('ratelimit:activity:userX:post:create', { score: Date.now(), value: 'x' });
    // Ensure ttl returns -1 (already default)
    await limiter.cleanup();
    expect(client.zCard('ratelimit:activity:userX:post:create')).resolves.toBe(0);
    expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({ deletedCount: expect.any(Number) }), expect.any(String));
  });
});
