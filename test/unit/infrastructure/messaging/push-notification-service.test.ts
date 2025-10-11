import { PushNotificationService, PushNotificationRequest } from '../../../../src/infrastructure/messaging/push-notification-service';
import { SNS } from '@aws-sdk/client-sns';

// Minimal in-memory cache mock
class FakeCache {
  store = new Map<string, any>();
  async get<T>(key: string): Promise<T | undefined> { return this.store.get(key); }
  async set(key: string, value: any): Promise<void> { this.store.set(key, value); }
}

// Stub SNS (only methods we use)
class FakeSNS {
  created: string[] = [];
  published: any[] = [];
  async createPlatformEndpoint(params: any) {
    this.created.push(params.Token);
    return { EndpointArn: `arn:endpoint:${params.Token}` };
  }
  async publish(params: any) {
    this.published.push(params);
    return { MessageId: 'mid-1' };
  }
}

describe('PushNotificationService', () => {
  let svc: PushNotificationService;
  let sns: FakeSNS;
  let cache: FakeCache;

  beforeEach(() => {
    sns = new FakeSNS();
    cache = new FakeCache();
    svc = new PushNotificationService(sns as unknown as SNS, cache as any);
  });

  it('registers and sends to a single iOS device', async () => {
    await svc.registerDeviceToken('u1', 'tok-ios', 'ios');
    const req: PushNotificationRequest = { userId: 'u1', title: 'Hello', body: 'World' };
    await svc.send(req);
    expect(sns.created).toContain('tok-ios');
    expect(sns.published.length).toBe(1);
    const payload = JSON.parse(sns.published[0].Message).APNS;
    expect(payload).toContain('aps');
  });

  it('skips send when no tokens', async () => {
    const req: PushNotificationRequest = { userId: 'none', title: 'N', body: 'B' };
    await svc.send(req); // should not throw
    expect(sns.published.length).toBe(0);
  });

  it('handles multiple platforms and data/image/action fields', async () => {
    await svc.registerDeviceToken('u2', 'tok-ios', 'ios');
    await svc.registerDeviceToken('u2', 'tok-android', 'android');
    await svc.registerDeviceToken('u2', 'tok-web', 'web');
    await svc.send({ userId: 'u2', title: 'T', body: 'B', data: { k: 'v' }, imageUrl: 'img.png', actionUrl: 'https://x', badge: 3 });
    expect(sns.published.length).toBe(3);
  });

  it('removes invalid token on publish error', async () => {
    await svc.registerDeviceToken('u3', 'bad-token', 'ios');
    // Force publish to throw with invalid code
    jest.spyOn(sns, 'publish').mockRejectedValueOnce({ code: 'EndpointDisabled' });
    await svc.send({ userId: 'u3', title: 'X', body: 'Y' });
    // Token should be removed from cache
    const tokens = await (cache.get as any)(`device_tokens:u3`);
    expect(tokens).toEqual([]);
  });

  it('badge count operations work', async () => {
    expect(await svc.getBadgeCount('u4')).toBe(0);
    await svc.incrementBadgeCount('u4');
    await svc.incrementBadgeCount('u4');
    expect(await svc.getBadgeCount('u4')).toBe(2);
    await svc.resetBadgeCount('u4');
    expect(await svc.getBadgeCount('u4')).toBe(0);
  });
});
