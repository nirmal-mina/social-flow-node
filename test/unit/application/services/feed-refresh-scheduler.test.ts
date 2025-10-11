import { FeedRefreshScheduler, createFeedRefreshScheduler } from '../../../../src/application/services/feed-refresh-scheduler';
import { jest } from '@jest/globals';

class FakeCache {
  store: Record<string, any> = {};
  async get(key: string) { return this.store[key]; }
  async set(key: string, val: any) { this.store[key] = val; }
  async delete(key: string) { delete this.store[key]; }
}

class FakeGenerateFeedUseCase {
  calls: any[] = [];
  async execute(params: any) { this.calls.push(params); }
}

describe('FeedRefreshScheduler', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  function mkScheduler(opts: Partial<any> = {}) {
    const cache = new FakeCache();
    const useCase = new FakeGenerateFeedUseCase();
    const config = { enabled: true, interval: 1, batchSize: 2, activeUserThreshold: 24, ...opts };
    return { scheduler: new FeedRefreshScheduler(useCase as any, cache as any, config), cache, useCase };
  }

  test('refreshFeeds triggers refresh for all active users', async () => {
    const { scheduler, cache, useCase } = mkScheduler();
    cache.store['active_users'] = ['u1', 'u2', 'u3'];
    await (scheduler as any).refreshFeeds();
    expect(useCase.calls.length).toBe(3);
  });

  test('stop disables interval', () => {
    const { scheduler } = mkScheduler();
    scheduler.start();
    scheduler.stop();
    expect(scheduler.getStatus().isRunning).toBe(false);
  });

  test('refreshFeeds handles empty active users', async () => {
    const { scheduler, cache } = mkScheduler();
    cache.store['active_users'] = [];
    await (scheduler as any).refreshFeeds();
    // Should not throw
  });

  test('refreshUserFeed clears cache and calls useCase', async () => {
    const { scheduler, cache, useCase } = mkScheduler();
    cache.store['feed:u1:initial'] = [1,2,3];
    await (scheduler as any).refreshUserFeed('u1');
    expect(cache.store['feed:u1:initial']).toBeUndefined();
    expect(useCase.calls[0].userId).toBe('u1');
  });

  test('createBatches splits array correctly', () => {
    const { scheduler } = mkScheduler({ batchSize: 2 });
    const batches = (scheduler as any).createBatches([1,2,3,4,5], 2);
    expect(batches.length).toBe(3);
    expect(batches[0]).toEqual([1,2]);
    expect(batches[2]).toEqual([5]);
  });

  test('trackMetrics stores metrics in cache', async () => {
    const { scheduler, cache } = mkScheduler();
    await (scheduler as any).trackMetrics({ refreshed: 2, errors: 1, duration: 100 });
    expect(cache.store['feed_refresh:metrics'].length).toBe(1);
    await (scheduler as any).trackMetrics({ refreshed: 3, errors: 0, duration: 50 });
    expect(cache.store['feed_refresh:metrics'].length).toBe(2);
  });

  test('triggerRefresh throws if not running', async () => {
    const { scheduler } = mkScheduler();
    await expect(scheduler.triggerRefresh()).rejects.toThrow('Scheduler not running');
  });
});