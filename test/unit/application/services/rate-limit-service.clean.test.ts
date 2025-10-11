import { RateLimitService } from '@application/services/rate-limit-service.js';
import { RateLimitExceededError } from '@utils/errors.js';
import { logger } from '@observability/logger.js';

// Mock logger to capture warnings/info without noise
jest.mock('@observability/logger.js', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// Minimal fake underlying limiter. We'll inject by replacing service.limiter (private at type level only)
class FakeLimiter {
  checkRateLimit = jest.fn(async (_id: string, _cfg: any, penalty: number) => ({
    allowed: true,
    remaining: 5,
    resetAt: new Date(Date.now() + 1000),
    retryAfter: undefined as number | undefined,
    penaltyMultiplier: penalty,
  }));
  getRateLimitStatus = jest.fn(async () => ({ allowed: true, remaining: 5, resetAt: new Date() }));
  recordViolation = jest.fn(async () => 1);
  getViolationCount = jest.fn(async () => 0);
  applyShadowBan = jest.fn(async () => {});
  isShadowBanned = jest.fn(async () => false);
  recordActivity = jest.fn(async () => {});
  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));
  trackMention = jest.fn(async () => 1);
  detectMentionStorm = jest.fn(async () => false);
  resetRateLimit = jest.fn(async () => {});
  cleanup = jest.fn(async () => {});
}

// Helper to create service with injected fake limiter
function createService(fake: FakeLimiter): RateLimitService {
  const svc = new RateLimitService('redis://localhost:6379') as any;
  svc.limiter = fake; // override private
  return svc as RateLimitService;
}

describe('RateLimitService (clean injection)', () => {
  let fake: FakeLimiter;
  let service: RateLimitService;

  beforeEach(() => {
    jest.clearAllMocks();
    fake = new FakeLimiter();
    service = createService(fake);
  });

  it('allows a basic request and calls underlying limiter', async () => {
    const result = await service.checkLimit({ context: 'post:create', identifier: 'user1' });
    expect(result.allowed).toBe(true);
    expect(fake.checkRateLimit).toHaveBeenCalledTimes(1);
    const [, , penalty] = fake.checkRateLimit.mock.calls[0];
    expect(penalty).toBe(1); // no violations
  });

  it('applies escalating penalties based on violations', async () => {
    fake.getViolationCount.mockResolvedValueOnce(1); // penalty 2
    await service.checkLimit({ context: 'post:create', identifier: 'user2', userId: 'user2' });
    expect(fake.checkRateLimit.mock.calls[0][2]).toBe(2);

    fake.checkRateLimit.mockClear();
    fake.getViolationCount.mockResolvedValueOnce(2); // penalty 4
    await service.checkLimit({ context: 'post:create', identifier: 'user3', userId: 'user3' });
    expect(fake.checkRateLimit.mock.calls[0][2]).toBe(4);

    fake.checkRateLimit.mockClear();
    fake.getViolationCount.mockResolvedValueOnce(5); // penalty 10
    await service.checkLimit({ context: 'post:create', identifier: 'user4', userId: 'user4' });
    expect(fake.checkRateLimit.mock.calls[0][2]).toBe(10);
  });

  it('returns shadow ban style denial when user is shadow banned', async () => {
    fake.isShadowBanned.mockResolvedValueOnce(true);
    const res = await service.checkLimit({ context: 'post:create', identifier: 'userX', userId: 'userX' });
    expect(res.allowed).toBe(false);
    expect(res.retryAfter).toBe(3600);
    expect(fake.checkRateLimit).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ userId: 'userX' }), 'Shadow banned user detected');
  });

  it('applies shadow ban after multiple violations on denial', async () => {
    fake.getViolationCount.mockResolvedValueOnce(3); // penalty 10
    fake.checkRateLimit.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetAt: new Date(Date.now() + 5000),
      retryAfter: 10,
      penaltyMultiplier: 10,
    });
    fake.recordViolation.mockResolvedValueOnce(5); // triggers shadow ban
    await service.checkLimit({ context: 'post:create', identifier: 'u5', userId: 'u5' });
    expect(fake.applyShadowBan).toHaveBeenCalledWith('u5', 24 * 60 * 60);
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u5', violations: 5 }), 'Shadow ban applied due to violations');
  });

  it('logs anomalous velocity but still allows request', async () => {
    fake.detectAnomalousVelocity.mockResolvedValueOnce({ isAnomalous: true, currentRate: 50, averageRate: 5 });
    await service.checkLimit({ context: 'post:create', identifier: 'uVel', userId: 'uVel' });
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ userId: 'uVel', context: 'post:create' }), 'Anomalous velocity detected');
  });

  it('logs mention storm when detected for post:create', async () => {
    fake.detectMentionStorm.mockResolvedValueOnce(true);
    await service.checkLimit({ context: 'post:create', identifier: 'uM', userId: 'uM' });
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ userId: 'uM', context: 'post:create' }), 'Mention storm detected');
  });

  it('enforceLimit throws RateLimitExceededError when limit exceeded', async () => {
    fake.getViolationCount.mockResolvedValueOnce(2);
    fake.checkRateLimit.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetAt: new Date(Date.now() + 3000),
      retryAfter: 3,
      penaltyMultiplier: 4,
    });
    await expect(
      service.enforceLimit({ context: 'post:create', identifier: 'boom', userId: 'boom' }),
    ).rejects.toBeInstanceOf(RateLimitExceededError);
  });

  it('trackMention logs warning when count threshold exceeded', async () => {
    fake.trackMention.mockResolvedValueOnce(21);
    await service.trackMention('userA', 'userB');
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ userId: 'userA', mentionCount: 21 }), 'Potential mention storm');
  });

  it('getStatus delegates to limiter', async () => {
    await service.getStatus('post:create', 'id-status');
    expect(fake.getRateLimitStatus).toHaveBeenCalled();
  });

  it('resetLimit delegates and logs', async () => {
    await service.resetLimit('identX');
    expect(fake.resetRateLimit).toHaveBeenCalledWith('identX');
    expect(logger.info).toHaveBeenCalled();
  });

  it('shadowBanUser delegates to limiter and logs', async () => {
    await service.shadowBanUser('userSB', 120);
    expect(fake.applyShadowBan).toHaveBeenCalledWith('userSB', 120);
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ userId: 'userSB', durationSeconds: 120 }), 'Shadow ban applied manually');
  });

  it('cleanup delegates to limiter', async () => {
    await service.cleanup();
    expect(fake.cleanup).toHaveBeenCalled();
  });
});
