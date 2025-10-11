// @ts-nocheck
import { AnalyzeFunnelUseCase, PREDEFINED_FUNNELS } from '../../../../../src/application/use-cases/analytics/analyze-funnel';
import { GetDashboardMetricsUseCase } from '../../../../../src/application/use-cases/analytics/get-dashboard-metrics';
import { GetTimeSeriesUseCase } from '../../../../../src/application/use-cases/analytics/get-time-series';
import { AnalyticsService, TimeRange } from '../../../../../src/application/services/analytics-service';

// Mocks for observability
jest.mock('@observability/logger', () => ({ logger: { info: jest.fn(), debug: jest.fn(), warn: jest.fn(), error: jest.fn() } }));
jest.mock('@observability/metrics', () => ({ metrics: { histogram: jest.fn(), increment: jest.fn() } }));

interface MinimalCache {
  get<T>(k:string): Promise<T|null>;
  set<T>(k:string,v:T,ttl?:number): Promise<void>;
  delete(k:string): Promise<void>;
}

class InMemoryCache implements MinimalCache {
  private store = new Map<string,string>();
  async get<T>(k:string){ const v=this.store.get(k); return v? JSON.parse(v) as T : null; }
  async set<T>(k:string,v:T,ttl?:number){ this.store.set(k, JSON.stringify(v)); }
  async delete(k:string){ this.store.delete(k); }
}

// Minimal fake AnalyticsService returning deterministic data
const FakeAnalyticsService: Pick<AnalyticsService, 'getDashboardMetrics' | 'getTimeSeries' | 'analyzeFunnel'> = {
  async getDashboardMetrics(range: TimeRange){ return { dailyActiveUsers: 10, weeklyActiveUsers: 50, monthlyActiveUsers: 200, newSignups: 5, avgSessionDuration: 120, avgPostsPerUser: 2, avgTimeOnPlatform: 5, postsCreated: 7, videosUploaded: 3, livestreamsStarted: 1, commentsCreated: 4, period: range }; },
  async getTimeSeries(eventName:any, range:TimeRange, interval:any){ return { metric: eventName, dataPoints: [{ timestamp: range.start, value: 1 }, { timestamp: range.end, value: 2 }], aggregation: 'count', interval }; },
  async analyzeFunnel(steps:any, range:TimeRange){ return { funnelName: 'Custom Funnel', steps, period: range, results: steps.map((s:any,i:number)=> ({ step:s, users: Math.max(1, 10 - i*2), conversionRate: i? 80:100, dropoffRate: i?20:0 })) }; }
};

const makeRange = (): TimeRange => ({ start: new Date(Date.now()-60_000), end: new Date() });

describe('Analytics Use Cases', () => {
  const cache = new InMemoryCache();
  const analytics = FakeAnalyticsService as any;

  test('GetDashboardMetricsUseCase cache miss then hit', async () => {
    const uc = new GetDashboardMetricsUseCase(analytics as any, cache as any);
    const first = await uc.execute({ period: 'today' });
    expect(first.cacheHit).toBe(false);
    expect(first.metrics.dailyActiveUsers).toBe(10);
    const second = await uc.execute({ period: 'today' });
    expect(second.cacheHit).toBe(true);
    expect(second.metrics.dailyActiveUsers).toBe(10);
  });

  test('GetTimeSeriesUseCase validation errors', async () => {
    const uc = new GetTimeSeriesUseCase(analytics as any, cache as any);
    const range = makeRange();
    await expect(uc.execute({ eventName: 'page.viewed' as any, range: { start: range.end, end: range.start }, interval: 'hour' })).rejects.toThrow('Start time must be before end time');
  });

  test('GetTimeSeriesUseCase cache hit flow', async () => {
    const uc = new GetTimeSeriesUseCase(analytics as any, cache as any);
    const range = makeRange();
    const req = { eventName: 'feature.used' as any, range, interval: 'day' as const };
    const first = await uc.execute(req);
    expect(first.cacheHit).toBe(false);
    const second = await uc.execute(req);
    expect(second.cacheHit).toBe(true);
    expect(second.timeSeries.dataPoints.length).toBe(2);
  });

  test('AnalyzeFunnelUseCase cache miss and insights', async () => {
    const uc = new AnalyzeFunnelUseCase(analytics as any, cache as any);
    const range = makeRange();
    const steps = PREDEFINED_FUNNELS.signup.steps;
    const first = await uc.execute({ funnelName: 'signup', steps, range });
    expect(first.cacheHit).toBe(false);
    expect(first.funnel.results.length).toBe(steps.length);
    expect(first.insights.totalEntries).toBeGreaterThan(0);
    const second = await uc.execute({ funnelName: 'signup', steps, range });
    expect(second.cacheHit).toBe(true);
  });

  test('AnalyzeFunnelUseCase validation errors', async () => {
    const uc = new AnalyzeFunnelUseCase(analytics as any, cache as any);
    const range = makeRange();
    await expect(uc.execute({ funnelName: 'bad', steps: [{ name:'Only', eventName: 'x' as any, order:1 }], range })).rejects.toThrow('Funnel must have at least 2 steps');
  });
});
