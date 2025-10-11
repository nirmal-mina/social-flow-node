import { RedisCacheService } from '@infrastructure/cache/redis-cache';

// Mock metricsService and logger to avoid external CloudWatch calls and noisy logs
jest.mock('@observability/metrics.js', () => ({
  metricsService: {
    putMetric: jest.fn().mockResolvedValue(undefined),
    recordLatency: jest.fn().mockResolvedValue(undefined),
    recordCacheOperation: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@observability/logger.js', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

function createService() {
  return new RedisCacheService();
}

describe('RedisCacheService', () => {
  test('set and get round trip', async () => {
    const svc = createService();
    await svc.set('a', { x: 1 }, 10);
    const val = await svc.get('a');
    expect(val).toEqual({ x: 1 });
  });

  test('get miss returns null', async () => {
    const svc = createService();
    const val = await svc.get('missing');
    expect(val).toBeNull();
  });

  test('delete removes key', async () => {
    const svc = createService();
    await svc.set('k', 5, 10);
    await svc.delete('k');
    expect(await svc.get('k')).toBeNull();
  });

  test('increment and decrement', async () => {
    const svc = createService();
    const v1 = await svc.increment('counter');
    const v2 = await svc.increment('counter', 2);
    const v3 = await svc.decrement('counter');
    expect([v1, v2, v3]).toEqual([1, 3, 2]);
  });

  test('exists', async () => {
    const svc = createService();
    await svc.set('present', 1, 10);
    expect(await svc.exists('present')).toBe(true);
    expect(await svc.exists('missing')).toBe(false);
  });

  test('mset and mget', async () => {
    const svc = createService();
    await svc.mset([
      { key: 'k1', value: 1, ttl: 10 },
      { key: 'k2', value: { a: 2 }, ttl: 10 },
    ]);
    const [v1, v2, v3] = await svc.mget(['k1', 'k2', 'k3']);
    expect(v1).toBe(1);
    expect(v2).toEqual({ a: 2 });
    expect(v3).toBeNull();
  });

  test('deletePattern removes matching keys', async () => {
    const svc = createService();
    await svc.mset([
      { key: 'user:1', value: 1 },
      { key: 'user:2', value: 2 },
      { key: 'post:1', value: 3 },
    ]);
    await svc.deletePattern('user:*');
    const [u1, u2, p1] = await svc.mget(['user:1', 'user:2', 'post:1']);
    expect(u1).toBeNull();
    expect(u2).toBeNull();
    expect(p1).toBe(3);
  });

  test('warmCache fetches and stores', async () => {
    const svc = createService();
    const result = await svc.warmCache('warm:key', async () => 42, 10);
    expect(result).toBe(42);
    const cached = await svc.get('warm:key');
    expect(cached).toBe(42);
  });
});
