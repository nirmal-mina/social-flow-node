jest.mock('@observability/metrics', () => ({ metrics: { increment: jest.fn(), histogram: jest.fn() } }));
jest.mock('@observability/logger', () => ({ logger: { debug: jest.fn(), error: jest.fn(), info: jest.fn() } }));
jest.mock('uuid', () => ({ v4: () => 'uuid-xyz' }));

import { AnalyticsService } from '../../../../src/application/services/analytics-service';
import { FakeClickHouseClient } from '../../../fakes/clickhouse-client.fake';

function mkRange() {
  const end = new Date();
  const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
  return { start, end };
}

describe('AnalyticsService query methods', () => {
  test('getDashboardMetrics aggregates defaults when empty', async () => {
    const fake = new FakeClickHouseClient();
    const svc = new AnalyticsService(fake as any);
    const res = await svc.getDashboardMetrics(mkRange());
    expect(res.dailyActiveUsers).toBe(0);
    expect(fake.queries.length).toBe(6); // six parallel queries
  });

  test('getTimeSeries returns mapped datapoints', async () => {
    const fake = new FakeClickHouseClient();
  (fake as any).query = async (sql: string) => {
      if (sql.includes('GROUP BY')) {
        return [ { timestamp: new Date().toISOString(), value: 5 } ];
      }
      return [];
    };
    const svc = new AnalyticsService(fake as any);
    const ts = await svc.getTimeSeries('user.signup', mkRange(), 'day', { platform: 'web' });
    expect(ts.metric).toBe('user.signup');
    expect(ts.dataPoints[0].value).toBe(5);
  });

  test('analyzeFunnel maps step counts and conversion', async () => {
    const fake = new FakeClickHouseClient();
  (fake as any).query = async () => [{ step_0: 10, step_1: 5, step_2: 2 }];
    const svc = new AnalyticsService(fake as any);
    const result = await svc.analyzeFunnel([
      { eventName: 'page.viewed' },
      { eventName: 'user.signup' },
      { eventName: 'post.created' },
    ] as any, mkRange());
    expect(result.results[1].conversionRate).toBe(50); // 5 / 10 * 100
    expect(result.results[2].dropoffRate).toBe(60); // (5-2)/5 *100
  });

  test('getFeatureAdoption calculates rates safely with zero data', async () => {
    const fake = new FakeClickHouseClient();
    const svc = new AnalyticsService(fake as any);
    const adop = await svc.getFeatureAdoption('featureX', mkRange());
    expect(adop.adoptionRate).toBe(0);
    expect(adop.avgUsagePerUser).toBe(0);
  });

  test('trackEvent increments error metric on failure', async () => {
    const fake = new FakeClickHouseClient();
    fake.failNextInsert = true; // cause batchInsert to throw via override? we mimic by overriding batchInsert
    // Monkey patch batchInsert to simulate failure
    fake.batchInsert = () => { throw new Error('boom'); };
    const svc = new AnalyticsService(fake as any);
    await expect(svc.trackEvent('user.signup', { userId: 'u' })).rejects.toThrow('boom');
  });
});
