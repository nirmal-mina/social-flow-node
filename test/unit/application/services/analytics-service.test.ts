jest.mock('@observability/metrics', () => ({ metrics: { increment: jest.fn(), histogram: jest.fn() } }));
jest.mock('@observability/logger', () => ({ logger: { debug: jest.fn(), error: jest.fn(), info: jest.fn() } }));

import { AnalyticsService } from '@application/services/analytics-service';
import { FakeClickHouseClient } from '../../../fakes/clickhouse-client.fake';

// Minimal uuid mock to keep deterministic
jest.mock('uuid', () => ({ v4: () => 'uuid-123' }));

function createService() {
  const fake = new FakeClickHouseClient();
  const svc = new AnalyticsService(fake as any);
  return { svc, fake };
}

describe('AnalyticsService basic tracking', () => {
  test('trackEvent batches into clickhouse client', async () => {
    const { svc, fake } = createService();
    const id = await svc.trackEvent('user.signup', { userId: 'u1', properties: { plan: 'pro' } });
    expect(id).toBe('uuid-123');
    // batchInsert captured in fake as immediate insert collection
    const insert = fake.inserts.find(i => i.table === 'events');
    expect(insert).toBeTruthy();
    expect(insert!.rows[0].event_name).toBe('user.signup');
  });

  test('trackPageView delegates to trackEvent', async () => {
    const { svc, fake } = createService();
    await svc.trackPageView('/home', { userId: 'u2' });
    const insert = fake.inserts.find(i => i.table === 'events');
    expect(insert?.rows[0].properties).toContain('"url":"/home"');
  });

  test('trackFeatureUsage stores feature name', async () => {
    const { svc, fake } = createService();
    await svc.trackFeatureUsage('featureA', 'user-x');
    const row = fake.inserts.find(i => i.table === 'events')?.rows.pop();
    expect(row?.event_name).toBe('feature.used');
    expect(row?.properties).toContain('feature_name');
  });
});
