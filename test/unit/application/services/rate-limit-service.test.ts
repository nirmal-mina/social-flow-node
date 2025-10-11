import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';import { RateLimitService, type RateLimitContext } from '../../../../src/application/services/rate-limit-service.js';/**

import { RateLimitExceededError } from '../../../../src/utils/errors.js';

import { logger } from '../../../../src/observability/logger.js';import { RateLimitExceededError } from '../../../../src/utils/errors.js';



jest.mock('../../../../src/observability/logger.js', () => ({import { logger } from '../../../../src/observability/logger.js';import { RateLimitExceededError } from '../../../../src/utils/errors.js';

  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

}));



class FakeLimiter {jest.mock('../../../../src/observability/logger.js', () => ({import { logger } from '../../../../src/observability/logger.js';import { RateLimitExceededError } from '../../../../src/utils/errors.js';

  checkRateLimit = jest.fn(async (_id, _cfg, penalty) => ({

    allowed: penalty < 10,  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

    remaining: penalty < 10 ? 1 : 0,

    resetAt: new Date(Date.now() + 1000),}));

    retryAfter: penalty >= 10 ? 5 : undefined,

    penaltyMultiplier: penalty,

  }));

  getRateLimitStatus = jest.fn(async () => ({class FakeLimiter {jest.mock('../../../../src/observability/logger.js', () => ({import { logger } from '../../../../src/observability/logger.js';import { RateLimitExceededError } from '../../../../src/utils/errors.js';

    allowed: true,

    remaining: 5,  checkRateLimit = jest.fn(async (_id, _cfg, penalty) => ({

    resetAt: new Date(Date.now() + 5000),

  }));    allowed: penalty < 10,  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

  recordViolation = jest.fn(async () => 1);

  getViolationCount = jest.fn(async () => 0);    remaining: penalty < 10 ? 1 : 0,

  applyShadowBan = jest.fn(async () => {});

  isShadowBanned = jest.fn(async () => false);    resetAt: new Date(Date.now() + 1000),}));

  recordActivity = jest.fn(async () => {});

  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));    retryAfter: penalty >= 10 ? 5 : undefined,

  trackMention = jest.fn(async () => 1);

  detectMentionStorm = jest.fn(async () => false);    penaltyMultiplier: penalty,

  resetRateLimit = jest.fn(async () => {});

  cleanup = jest.fn(async () => {});  }));

}

  getRateLimitStatus = jest.fn(async () => ({class FakeLimiter {jest.mock('../../../../src/observability/logger.js', () => ({import { logger } from '../../../../src/observability/logger.js';import { RateLimitExceededError } from '../../../../src/utils/errors.js';

describe('RateLimitService', () => {

  let service;    allowed: true,

  let fake;

    remaining: 5,  checkRateLimit = jest.fn(async (_id, _cfg, penalty) => ({

  beforeEach(() => {

    fake = new FakeLimiter();    resetAt: new Date(Date.now() + 5000),

    service = new RateLimitService('redis://localhost:6379');

    service.limiter = fake;  }));    allowed: penalty < 10,  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

    jest.clearAllMocks();

  });  recordViolation = jest.fn(async () => 1);



  it('allows request when below limit', async () => {  getViolationCount = jest.fn(async () => 0);    remaining: penalty < 10 ? 1 : 0,

    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });

    expect(result.allowed).toBe(true);  applyShadowBan = jest.fn(async () => {});

    expect(fake.checkRateLimit).toHaveBeenCalled();

  });  isShadowBanned = jest.fn(async () => false);    resetAt: new Date(Date.now() + 1000),}));



  it('applies dynamic adjustments for premium user', () => {  recordActivity = jest.fn(async () => {});

    const base = service.baseConfigs['post:create'];

    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));    retryAfter: penalty >= 10 ? 5 : undefined,

    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);

  });  trackMention = jest.fn(async () => 1);



  it('applies stricter limits for very new account', () => {  detectMentionStorm = jest.fn(async () => false);    penaltyMultiplier: penalty,

    const base = service.baseConfigs['post:create'];

    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });  resetRateLimit = jest.fn(async () => {});

    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });  cleanup = jest.fn(async () => {});  }));



  it('calculates penalty escalation', () => {}

    expect(service.calculatePenalty(0)).toBe(1);

    expect(service.calculatePenalty(1)).toBe(2);  getRateLimitStatus = jest.fn(async () => ({class FakeLimiter {jest.mock('../../../../src/observability/logger.js', () => ({import { logger } from '../../../../src/observability/logger.js';import { RateLimitExceededError } from '../../../../src/utils/errors.js';

    expect(service.calculatePenalty(2)).toBe(4);

    expect(service.calculatePenalty(99)).toBe(10);describe('RateLimitService', () => {

  });

  let service;    allowed: true,

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    fake.getViolationCount.mockResolvedValueOnce(3);  let fake;

    fake.checkRateLimit.mockResolvedValueOnce({

      allowed: false,    remaining: 5,  checkRateLimit = jest.fn(async (_id, _cfg, penalty) => ({

      remaining: 0,

      resetAt: new Date(Date.now() + 5000),  beforeEach(() => {

      retryAfter: 5,

      penaltyMultiplier: 10,    fake = new FakeLimiter();    resetAt: new Date(Date.now() + 5000),

    });

    await expect(    service = new RateLimitService('redis://localhost:6379');

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),

    ).rejects.toBeInstanceOf(RateLimitExceededError);    service.limiter = fake;  }));    allowed: penalty < 10,  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

  });

    jest.clearAllMocks();

  it('tracks mentions and logs warning when threshold exceeded', async () => {

    fake.trackMention.mockResolvedValueOnce(25);  });  recordViolation = jest.fn(async () => 1);

    await service.trackMention('user-a', 'user-b');

    expect(logger.warn).toHaveBeenCalledWith(

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),

      'Potential mention storm',  it('allows request when below limit', async () => {  getViolationCount = jest.fn(async () => 0);    remaining: penalty < 10 ? 1 : 0,

    );

  });    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });



  it('records velocity when allowed and does not warn if not anomalous', async () => {    expect(result.allowed).toBe(true);  applyShadowBan = jest.fn(async () => {});

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');    expect(fake.checkRateLimit).toHaveBeenCalled();

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();

    expect(logger.warn).not.toHaveBeenCalledWith(expect.any(Object), 'Anomalous velocity detected');  });  isShadowBanned = jest.fn(async () => false);    resetAt: new Date(Date.now() + 1000),}));

  });



  it('returns status via getStatus', async () => {

    const status = await service.getStatus('post:create', 'tester');  it('applies dynamic adjustments for premium user', () => {  recordActivity = jest.fn(async () => {});

    expect(status.allowed).toBe(true);

    expect(fake.getRateLimitStatus).toHaveBeenCalled();    const base = service.baseConfigs['post:create'];

  });

    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));    retryAfter: penalty >= 10 ? 5 : undefined,

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('u-shadow', 3600);    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);

  });  });  trackMention = jest.fn(async () => 1);



  it('resetLimit delegates and logs', async () => {

    await service.resetLimit('u-reset');

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');  it('applies stricter limits for very new account', () => {  detectMentionStorm = jest.fn(async () => false);    penaltyMultiplier: penalty,

    expect(logger.info).toHaveBeenCalled();

  });    const base = service.baseConfigs['post:create'];



  it('cleanup delegates', async () => {    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });  resetRateLimit = jest.fn(async () => {});

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });

});  });  cleanup = jest.fn(async () => {});  }));




  it('calculates penalty escalation', () => {}

    expect(service.calculatePenalty(0)).toBe(1);

    expect(service.calculatePenalty(1)).toBe(2);  getRateLimitStatus = jest.fn(async () => ({class FakeLimiter {jest.mock('../../../../src/observability/logger.js', () => ({import { logger } from '../../../../src/observability/logger.js';import { RateLimitExceededError } from '../../../../src/utils/errors.js';

    expect(service.calculatePenalty(2)).toBe(4);

    expect(service.calculatePenalty(99)).toBe(10);describe('RateLimitService', () => {

  });

  let service;    allowed: true,

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    fake.getViolationCount.mockResolvedValueOnce(3);  let fake;

    fake.checkRateLimit.mockResolvedValueOnce({

      allowed: false,    remaining: 5,  checkRateLimit = jest.fn(async (_id, _cfg, penalty) => ({

      remaining: 0,

      resetAt: new Date(Date.now() + 5000),  beforeEach(() => {

      retryAfter: 5,

      penaltyMultiplier: 10,    fake = new FakeLimiter();    resetAt: new Date(Date.now() + 5000),

    });

    await expect(    service = new RateLimitService('redis://localhost:6379');

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),

    ).rejects.toBeInstanceOf(RateLimitExceededError);    service.limiter = fake;  }));    allowed: penalty < 10,  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

  });

    jest.clearAllMocks();

  it('tracks mentions and logs warning when threshold exceeded', async () => {

    fake.trackMention.mockResolvedValueOnce(25);  });  recordViolation = jest.fn(async () => 1);

    await service.trackMention('user-a', 'user-b');

    expect(logger.warn).toHaveBeenCalledWith(

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),

      'Potential mention storm',  it('allows request when below limit', async () => {  getViolationCount = jest.fn(async () => 0);    remaining: penalty < 10 ? 1 : 0,

    );

  });    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });



  it('records velocity when allowed and does not warn if not anomalous', async () => {    expect(result.allowed).toBe(true);  applyShadowBan = jest.fn(async () => {});

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');    expect(fake.checkRateLimit).toHaveBeenCalled();

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();

    expect(logger.warn).not.toHaveBeenCalledWith(expect.any(Object), 'Anomalous velocity detected');  });  isShadowBanned = jest.fn(async () => false);    resetAt: new Date(Date.now() + 1000),}));

  });



  it('returns status via getStatus', async () => {

    const status = await service.getStatus('post:create', 'tester');  it('applies dynamic adjustments for premium user', () => {  recordActivity = jest.fn(async () => {});

    expect(status.allowed).toBe(true);

    expect(fake.getRateLimitStatus).toHaveBeenCalled();    const base = service.baseConfigs['post:create'];

  });

    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));    retryAfter: penalty >= 10 ? 5 : undefined,

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('u-shadow', 3600);    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);

  });  });  trackMention = jest.fn(async () => 1);



  it('resetLimit delegates and logs', async () => {

    await service.resetLimit('u-reset');

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');  it('applies stricter limits for very new account', () => {  detectMentionStorm = jest.fn(async () => false);    penaltyMultiplier: penalty,

    expect(logger.info).toHaveBeenCalled();

  });    const base = service.baseConfigs['post:create'];



  it('cleanup delegates', async () => {    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });  resetRateLimit = jest.fn(async () => {});

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });

});  });  cleanup = jest.fn(async () => {});  }));




  it('calculates penalty escalation', () => {}

    expect(service.calculatePenalty(0)).toBe(1);

    expect(service.calculatePenalty(1)).toBe(2);  getRateLimitStatus = jest.fn(async () => ({class FakeLimiter {jest.mock('../../../../src/observability/logger.js', () => ({import { logger } from '../../../../src/observability/logger.js';import { RedisRateLimiter } from '../../../../src/infrastructure/cache/redis-rate-limiter.js'; * Rate Limit Service Tests

    expect(service.calculatePenalty(2)).toBe(4);

    expect(service.calculatePenalty(99)).toBe(10);describe('RateLimitService', () => {

  });

  let service;    allowed: true,

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    fake.getViolationCount.mockResolvedValueOnce(3);  let fake;

    fake.checkRateLimit.mockResolvedValueOnce({

      allowed: false,    remaining: 5,  checkRateLimit = jest.fn(async (_id: string, _cfg: any, penalty: number) => ({

      remaining: 0,

      resetAt: new Date(Date.now() + 5000),  beforeEach(() => {

      retryAfter: 5,

      penaltyMultiplier: 10,    fake = new FakeLimiter();    resetAt: new Date(Date.now() + 5000),

    });

    await expect(    service = new RateLimitService('redis://localhost:6379');

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),

    ).rejects.toBeInstanceOf(RateLimitExceededError);    service.limiter = fake;  }));    allowed: penalty < 10,  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

  });

    jest.clearAllMocks();

  it('tracks mentions and logs warning when threshold exceeded', async () => {

    fake.trackMention.mockResolvedValueOnce(25);  });  recordViolation = jest.fn(async () => 1);

    await service.trackMention('user-a', 'user-b');

    expect(logger.warn).toHaveBeenCalledWith(

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),

      'Potential mention storm',  it('allows request when below limit', async () => {  getViolationCount = jest.fn(async () => 0);    remaining: penalty < 10 ? 1 : 0,

    );

  });    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });



  it('records velocity when allowed and does not warn if not anomalous', async () => {    expect(result.allowed).toBe(true);  applyShadowBan = jest.fn(async () => {});

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');    expect(fake.checkRateLimit).toHaveBeenCalled();

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();

    expect(logger.warn).not.toHaveBeenCalledWith(expect.any(Object), 'Anomalous velocity detected');  });  isShadowBanned = jest.fn(async () => false);    resetAt: new Date(Date.now() + 1000),}));

  });



  it('returns status via getStatus', async () => {

    const status = await service.getStatus('post:create', 'tester');  it('applies dynamic adjustments for premium user', () => {  recordActivity = jest.fn(async () => {});

    expect(status.allowed).toBe(true);

    expect(fake.getRateLimitStatus).toHaveBeenCalled();    const base = service.baseConfigs['post:create'];

  });

    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));    retryAfter: penalty >= 10 ? 5 : undefined,

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('u-shadow', 3600);    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);

  });  });  trackMention = jest.fn(async () => 1);



  it('resetLimit delegates and logs', async () => {

    await service.resetLimit('u-reset');

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');  it('applies stricter limits for very new account', () => {  detectMentionStorm = jest.fn(async () => false);    penaltyMultiplier: penalty,

    expect(logger.info).toHaveBeenCalled();

  });    const base = service.baseConfigs['post:create'];



  it('cleanup delegates', async () => {    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });  resetRateLimit = jest.fn(async () => {});

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });

});  });  cleanup = jest.fn(async () => {});  }));




  it('calculates penalty escalation', () => {}

    expect(service.calculatePenalty(0)).toBe(1);

    expect(service.calculatePenalty(1)).toBe(2);  getRateLimitStatus = jest.fn(async () => ({// Lightweight fake for the underlying RedisRateLimiter used internallyjest.mock('../../../../src/observability/logger.js', () => ({import { RateLimitExceededError } from '../../../../src/utils/errors.js'; * Comprehensive tests for rate limiting with context-specific rules

    expect(service.calculatePenalty(2)).toBe(4);

    expect(service.calculatePenalty(99)).toBe(10);describe('RateLimitService', () => {

  });

  let service;    allowed: true,

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    fake.getViolationCount.mockResolvedValueOnce(3);  let fake;

    fake.checkRateLimit.mockResolvedValueOnce({

      allowed: false,    remaining: 5,class FakeLimiter {

      remaining: 0,

      resetAt: new Date(Date.now() + 5000),  beforeEach(() => {

      retryAfter: 5,

      penaltyMultiplier: 10,    fake = new FakeLimiter();    resetAt: new Date(Date.now() + 5000),

    });

    await expect(    service = new RateLimitService('redis://localhost:6379');

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),

    ).rejects.toBeInstanceOf(RateLimitExceededError);    service.limiter = fake;  }));  checkRateLimit = jest.fn(async (_id: string, _cfg: any, penalty: number) => ({  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },

  });

    jest.clearAllMocks();

  it('tracks mentions and logs warning when threshold exceeded', async () => {

    fake.trackMention.mockResolvedValueOnce(25);  });  recordViolation = jest.fn(async () => 1);

    await service.trackMention('user-a', 'user-b');

    expect(logger.warn).toHaveBeenCalledWith(

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),

      'Potential mention storm',  it('allows request when below limit', async () => {  getViolationCount = jest.fn(async () => 0);    allowed: penalty < 10,

    );

  });    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });



  it('records velocity when allowed and does not warn if not anomalous', async () => {    expect(result.allowed).toBe(true);  applyShadowBan = jest.fn(async () => {});

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');    expect(fake.checkRateLimit).toHaveBeenCalled();

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();

    expect(logger.warn).not.toHaveBeenCalledWith(expect.any(Object), 'Anomalous velocity detected');  });  isShadowBanned = jest.fn(async () => false);    remaining: penalty < 10 ? 1 : 0,}));import { logger } from '../../../../src/observability/logger.js'; */

  });



  it('returns status via getStatus', async () => {

    const status = await service.getStatus('post:create', 'tester');  it('applies dynamic adjustments for premium user', () => {  recordActivity = jest.fn(async () => {});

    expect(status.allowed).toBe(true);

    expect(fake.getRateLimitStatus).toHaveBeenCalled();    const base = service.baseConfigs['post:create'];

  });

    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));    resetAt: new Date(Date.now() + 1000),

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('u-shadow', 3600);    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);

  });  });  trackMention = jest.fn(async () => 1);



  it('resetLimit delegates and logs', async () => {

    await service.resetLimit('u-reset');

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');  it('applies stricter limits for very new account', () => {  detectMentionStorm = jest.fn(async () => false);    retryAfter: penalty >= 10 ? 5 : undefined,

    expect(logger.info).toHaveBeenCalled();

  });    const base = service.baseConfigs['post:create'];



  it('cleanup delegates', async () => {    const adjusted = service.applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });  resetRateLimit = jest.fn(async () => {});

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });

});  });  cleanup = jest.fn(async () => {});    penaltyMultiplier: penalty,




  it('calculates penalty escalation', () => {}

    expect(service.calculatePenalty(0)).toBe(1);

    expect(service.calculatePenalty(1)).toBe(2);  }));// Minimal fake for RedisRateLimiter behavior used by RateLimitService

    expect(service.calculatePenalty(2)).toBe(4);

    expect(service.calculatePenalty(99)).toBe(10);describe('RateLimitService', () => {

  });

  let service: RateLimitService;  getRateLimitStatus = jest.fn(async () => ({

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    fake.getViolationCount.mockResolvedValueOnce(3);  let fake: FakeLimiter;

    fake.checkRateLimit.mockResolvedValueOnce({

      allowed: false,    allowed: true,class FakeLimiter {

      remaining: 0,

      resetAt: new Date(Date.now() + 5000),  beforeEach(() => {

      retryAfter: 5,

      penaltyMultiplier: 10,    fake = new FakeLimiter();    remaining: 5,

    });

    await expect(    service = new RateLimitService('redis://localhost:6379') as any;

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),

    ).rejects.toBeInstanceOf(RateLimitExceededError);    (service as any).limiter = fake; // override with fake    resetAt: new Date(Date.now() + 5000),  checkRateLimit = jest.fn(async (_id: string, _cfg: any, penalty: number) => ({jest.mock('../../../../src/observability/logger.js', () => ({import { RateLimitService } from '../../../../src/application/services/rate-limit-service.js';

  });

    jest.clearAllMocks();

  it('tracks mentions and logs warning when threshold exceeded', async () => {

    fake.trackMention.mockResolvedValueOnce(25);  });  }));

    await service.trackMention('user-a', 'user-b');

    expect(logger.warn).toHaveBeenCalledWith(

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),

      'Potential mention storm',  it('allows request when below limit', async () => {  recordViolation = jest.fn(async () => 1);    allowed: penalty < 10,

    );

  });    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });



  it('records velocity when allowed and does not warn if not anomalous', async () => {    expect(result.allowed).toBe(true);  getViolationCount = jest.fn(async () => 0);

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');    expect(fake.checkRateLimit).toHaveBeenCalled();

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();

    expect(logger.warn).not.toHaveBeenCalledWith(expect.any(Object), 'Anomalous velocity detected');  });  applyShadowBan = jest.fn(async () => {});    remaining: penalty < 10 ? 1 : 0,  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },import { RedisRateLimiter } from '../../../../src/infrastructure/cache/redis-rate-limiter.js';

  });



  it('returns status via getStatus', async () => {

    const status = await service.getStatus('post:create', 'tester');  it('applies dynamic adjustments for premium user', () => {  isShadowBanned = jest.fn(async () => false);

    expect(status.allowed).toBe(true);

    expect(fake.getRateLimitStatus).toHaveBeenCalled();    const base = (service as any).baseConfigs['post:create'];

  });

    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  recordActivity = jest.fn(async () => {});    resetAt: new Date(Date.now() + 1000),

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('u-shadow', 3600);    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);

  });  });  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));



  it('resetLimit delegates and logs', async () => {

    await service.resetLimit('u-reset');

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');  it('applies stricter limits for very new account', () => {  trackMention = jest.fn(async () => 1);    retryAfter: penalty >= 10 ? 5 : undefined,}));import { RateLimitExceededError } from '../../../../src/utils/errors.js';

    expect(logger.info).toHaveBeenCalled();

  });    const base = (service as any).baseConfigs['post:create'];



  it('cleanup delegates', async () => {    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });  detectMentionStorm = jest.fn(async () => false);

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });

});  });  resetRateLimit = jest.fn(async () => {});    penaltyMultiplier: penalty,




  it('calculates penalty escalation', () => {  cleanup = jest.fn(async () => {});

    expect((service as any).calculatePenalty(0)).toBe(1);

    expect((service as any).calculatePenalty(1)).toBe(2);  connect = jest.fn();  }));

    expect((service as any).calculatePenalty(2)).toBe(4);

    expect((service as any).calculatePenalty(99)).toBe(10);  disconnect = jest.fn();

  });

}  getRateLimitStatus = jest.fn(async () => ({

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    fake.getViolationCount.mockResolvedValueOnce(3); // escalate penalty to 10

    fake.checkRateLimit.mockResolvedValueOnce({

      allowed: false,describe('RateLimitService', () => {    allowed: true,// Provide a lightweight mock for RedisRateLimiter methods used// Mock the entire module

      remaining: 0,

      resetAt: new Date(Date.now() + 5000),  let service: RateLimitService;

      retryAfter: 5,

      penaltyMultiplier: 10,  let fake: FakeLimiter;    remaining: 5,

    });

    await expect(

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),

    ).rejects.toBeInstanceOf(RateLimitExceededError);  beforeEach(() => {    resetAt: new Date(Date.now() + 5000),class FakeLimiter implements Partial<RedisRateLimiter> {jest.mock('../../../../src/infrastructure/cache/redis-rate-limiter.js');

  });

    fake = new FakeLimiter();

  it('tracks mentions and logs warning when threshold exceeded', async () => {

    fake.trackMention.mockResolvedValueOnce(25);    service = new RateLimitService('redis://localhost:6379') as any;  }));

    await service.trackMention('user-a', 'user-b');

    expect(logger.warn).toHaveBeenCalledWith(    // Inject fake limiter (service constructs real one in ctor; override for tests)

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),

      'Potential mention storm',    (service as any).limiter = fake;  recordViolation = jest.fn(async () => 1);  public checkRateLimit = jest.fn(async (_id: string, _cfg: any, penalty: number) => ({jest.mock('redis', () => ({

    );

  });    jest.clearAllMocks();



  it('records velocity when allowed and does not warn if not anomalous', async () => {  });  getViolationCount = jest.fn(async () => 0);

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();

    expect(logger.warn).not.toHaveBeenCalledWith(expect.any(Object), 'Anomalous velocity detected');  it('allows request when below limit', async () => {  applyShadowBan = jest.fn(async () => {});    allowed: penalty < 10,  createClient: jest.fn().mockReturnValue({

  });

    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });

  it('returns status via getStatus', async () => {

    const status = await service.getStatus('post:create', 'tester');    expect(result.allowed).toBe(true);  isShadowBanned = jest.fn(async () => false);

    expect(status.allowed).toBe(true);

    expect(fake.getRateLimitStatus).toHaveBeenCalled();    expect(fake.checkRateLimit).toHaveBeenCalled();

  });

  });  recordActivity = jest.fn(async () => {});    remaining: penalty < 10 ? 1 : 0,    connect: jest.fn().mockResolvedValue(undefined),

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('u-shadow', 3600);

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);

  });  it('applies dynamic adjustments for premium user', () => {  detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));



  it('resetLimit delegates and logs', async () => {    const base = (service as any).baseConfigs['post:create'];

    await service.resetLimit('u-reset');

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  trackMention = jest.fn(async () => 1);    resetAt: new Date(Date.now() + 1000),    disconnect: jest.fn().mockResolvedValue(undefined),

    expect(logger.info).toHaveBeenCalled();

  });    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);



  it('cleanup delegates', async () => {  });  detectMentionStorm = jest.fn(async () => false);

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();

  });

});  it('applies stricter limits for very new account', () => {  resetRateLimit = jest.fn(async () => {});    retryAfter: penalty >= 10 ? 42 : undefined,    get: jest.fn(),


    const base = (service as any).baseConfigs['post:create'];

    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });  cleanup = jest.fn(async () => {});

    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });  connect = jest.fn();    penaltyMultiplier: penalty,    set: jest.fn(),



  it('calculates penalty escalation', () => {  disconnect = jest.fn();

    expect((service as any).calculatePenalty(0)).toBe(1);

    expect((service as any).calculatePenalty(1)).toBe(2);}  }));    del: jest.fn(),

    expect((service as any).calculatePenalty(2)).toBe(4);

    expect((service as any).calculatePenalty(99)).toBe(10);

  });

// Helper to set violation count path  public getRateLimitStatus = jest.fn(async () => ({    incr: jest.fn(),

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    // Make getViolationCount return 3 so penalty escalates to 10function setViolationCount(fake: FakeLimiter, count: number) {

    fake.getViolationCount.mockResolvedValueOnce(3);

    fake.checkRateLimit.mockResolvedValueOnce({  fake.getViolationCount.mockResolvedValueOnce(count);    allowed: true,    expire: jest.fn(),

      allowed: false,

      remaining: 0,}

      resetAt: new Date(Date.now() + 5000),

      retryAfter: 5,    remaining: 5,  }),

      penaltyMultiplier: 10,

    });describe('RateLimitService', () => {

    await expect(

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),  let service: RateLimitService;    resetAt: new Date(Date.now() + 5000),}));

    ).rejects.toBeInstanceOf(RateLimitExceededError);

  });  let fake: FakeLimiter;



  it('tracks mentions and logs warning when threshold exceeded', async () => {  }));

    fake.trackMention.mockResolvedValueOnce(25);

    await service.trackMention('user-a', 'user-b');  beforeEach(() => {

    expect(logger.warn).toHaveBeenCalledWith(

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),    fake = new FakeLimiter();  public recordViolation = jest.fn(async () => 1);describe('RateLimitService', () => {

      'Potential mention storm',

    );    service = new RateLimitService('redis://localhost:6379') as any;

  });

    (service as any).limiter = fake; // inject fake  public getViolationCount = jest.fn(async () => 0);  let rateLimitService: RateLimitService;

  it('records velocity when allowed and does not warn if not anomalous', async () => {

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });    jest.clearAllMocks();

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();  });  public applyShadowBan = jest.fn(async () => {});  let mockLimiterInstance: jest.Mocked<RedisRateLimiter>;

    expect(logger.warn).not.toHaveBeenCalledWith(expect.any(Object), 'Anomalous velocity detected');

  });



  it('returns status via getStatus', async () => {  it('allows request when below limit', async () => {  public isShadowBanned = jest.fn(async () => false);

    const status = await service.getStatus('post:create', 'tester');

    expect(status.allowed).toBe(true);    const result = await service.checkLimit({ context: 'post:create', identifier: 'id-1' });

    expect(fake.getRateLimitStatus).toHaveBeenCalled();

  });    expect(result.allowed).toBe(true);  public recordActivity = jest.fn(async () => {});  beforeEach(() => {



  it('shadowBanUser delegates to limiter', async () => {    expect(fake.checkRateLimit).toHaveBeenCalled();

    await service.shadowBanUser('u-shadow', 3600);

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);  });  public detectAnomalousVelocity = jest.fn(async () => ({ isAnomalous: false, currentRate: 1, averageRate: 1 }));    // Create a mock instance

  });



  it('resetLimit delegates and logs', async () => {

    await service.resetLimit('u-reset');  it('applies dynamic adjustments for premium user', () => {  public trackMention = jest.fn(async () => 1);    mockLimiterInstance = {

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');

    expect(logger.info).toHaveBeenCalled();    const base = (service as any).baseConfigs['post:create'];

  });

    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 30, isPremiumUser: true });  public detectMentionStorm = jest.fn(async () => false);      connect: jest.fn().mockResolvedValue(undefined),

  it('cleanup delegates', async () => {

    await service.cleanup();    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);

    expect(fake.cleanup).toHaveBeenCalled();

  });  });  public resetRateLimit = jest.fn(async () => {});      disconnect: jest.fn().mockResolvedValue(undefined),

});



  it('applies stricter limits for very new account', () => {  public cleanup = jest.fn(async () => {});      checkRateLimit: jest.fn(),

    const base = (service as any).baseConfigs['post:create'];

    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 0.2, isPremiumUser: false });}      resetRateLimit: jest.fn(),

    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests);

  });      getRateLimitStatus: jest.fn(),



  it('calculates penalty escalation', () => {describe('RateLimitService', () => {      isShadowBanned: jest.fn().mockResolvedValue(false),

    expect((service as any).calculatePenalty(0)).toBe(1);

    expect((service as any).calculatePenalty(1)).toBe(2);  let service: RateLimitService;      getViolationCount: jest.fn().mockResolvedValue(0),

    expect((service as any).calculatePenalty(2)).toBe(4);

    expect((service as any).calculatePenalty(99)).toBe(10);  let fake: FakeLimiter;      recordViolation: jest.fn().mockResolvedValue(0),

  });

      applyShadowBan: jest.fn(),

  it('throws on exceeded limit after multiple violations (shadow ban threshold path)', async () => {

    // Set violations so penalty becomes 10 and checkRateLimit returns denied  beforeEach(() => {      recordActivity: jest.fn(),

    setViolationCount(fake, 3); // -> penalty 10 via calculatePenalty

    fake.checkRateLimit.mockResolvedValueOnce({    fake = new FakeLimiter();      detectAnomalousVelocity: jest.fn().mockResolvedValue({ isAnomalous: false }),

      allowed: false,

      remaining: 0,    // Inject fake via casting (service constructs internally; patch after)      detectMentionStorm: jest.fn().mockResolvedValue(false),

      resetAt: new Date(Date.now() + 5000),

      retryAfter: 5,    service = new RateLimitService('redis://localhost:6379') as any;      trackMention: jest.fn().mockResolvedValue(1),

      penaltyMultiplier: 10,

    });    (service as any).limiter = fake;      cleanup: jest.fn(),

    await expect(

      service.enforceLimit({ context: 'post:create', identifier: 'user-x', userId: 'user-x' }),  });    } as unknown as jest.Mocked<RedisRateLimiter>;

    ).rejects.toBeInstanceOf(RateLimitExceededError);

  });



  it('tracks mentions and logs warning when threshold exceeded', async () => {  it('applies premium user multiplier in dynamic adjustments', async () => {    // Mock the constructor

    fake.trackMention.mockResolvedValueOnce(25);

    await service.trackMention('user-a', 'user-b');    const base = (service as any).baseConfigs['post:create'];    (RedisRateLimiter as jest.MockedClass<typeof RedisRateLimiter>).mockImplementation(

    expect(logger.warn).toHaveBeenCalledWith(

      expect.objectContaining({ userId: 'user-a', mentionCount: 25 }),    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 100, isPremiumUser: true });      () => mockLimiterInstance

      'Potential mention storm',

    );    expect(adjusted.maxRequests).toBe(base.maxRequests * 2);    );

  });

  });

  it('records velocity when allowed and does not warn if not anomalous', async () => {

    await service.checkLimit({ context: 'post:create', identifier: 'ip-1', userId: 'u1' });    rateLimitService = new RateLimitService('redis://localhost:6379');

    expect(fake.recordActivity).toHaveBeenCalledWith('u1', 'post:create');

    expect(fake.detectAnomalousVelocity).toHaveBeenCalled();  it('applies stricter limits for very new accounts', async () => {  });

  });

    const base = (service as any).baseConfigs['post:create'];

  it('returns status via getStatus', async () => {

    const status = await service.getStatus('post:create', 'tester');    const adjusted = (service as any).applyDynamicAdjustments(base, { accountAge: 0.1, isPremiumUser: false });  describe('Auth Context Rate Limits', () => {

    expect(status.allowed).toBe(true);

    expect(fake.getRateLimitStatus).toHaveBeenCalled();    expect(adjusted.maxRequests).toBeGreaterThan(0);    it('should enforce login rate limit (5 per minute)', async () => {

  });

    expect(adjusted.maxRequests).toBeLessThanOrEqual(base.maxRequests); // tightened      mockLimiter.checkLimit.mockResolvedValue({

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('u-shadow', 3600);  });        allowed: true,

    expect(fake.applyShadowBan).toHaveBeenCalledWith('u-shadow', 3600);

  });        tokensRemaining: 4,



  it('resetLimit delegates and logs', async () => {  it('calculates escalating penalties', () => {        resetAt: new Date(Date.now() + 60000),

    await service.resetLimit('u-reset');

    expect(fake.resetRateLimit).toHaveBeenCalledWith('u-reset');    expect((service as any).calculatePenalty(0)).toBe(1);      });

    expect(logger.info).toHaveBeenCalled();

  });    expect((service as any).calculatePenalty(1)).toBe(2);



  it('cleanup delegates', async () => {    expect((service as any).calculatePenalty(2)).toBe(4);      const result = await rateLimitService.checkLimit({

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();    expect((service as any).calculatePenalty(10)).toBe(10);        context: 'auth:login',

  });

});  });        identifier: '192.168.1.100',


      });

  it('returns status without consuming quota', async () => {

    const status = await service.getStatus('post:create', 'user:123');      expect(result.allowed).toBe(true);

    expect(status.allowed).toBe(true);      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(

    expect(fake.getRateLimitStatus).toHaveBeenCalled();        'ratelimit:auth:login:192.168.1.100',

  });        expect.objectContaining({

          maxRequests: 5,

  it('tracks mentions and warns on storm threshold', async () => {          windowMs: 60 * 1000,

    fake.trackMention.mockResolvedValueOnce(25); // exceed threshold        })

    await service.trackMention('user:1', 'user:2');      );

    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user:1', mentionCount: 25 }), 'Potential mention storm');    });

  });

    it('should reject when login rate limit exceeded', async () => {

  it('enforces limits and throws on exceeded', async () => {      mockLimiter.checkLimit.mockResolvedValue({

    // Force penalty high enough to cause denial        allowed: false,

    fake.getViolationCount.mockResolvedValueOnce(3); // -> penalty 10        tokensRemaining: 0,

    fake.checkRateLimit.mockResolvedValueOnce({        resetAt: new Date(Date.now() + 45000),

      allowed: false,      });

      remaining: 0,

      resetAt: new Date(Date.now() + 5_000),      await expect(

      retryAfter: 5,        rateLimitService.checkLimit({

      penaltyMultiplier: 10,          context: 'auth:login',

    });          identifier: '192.168.1.100',

    await expect(service.enforceLimit({ context: 'post:create', identifier: 'user:ex', userId: 'user:ex' })).rejects.toBeInstanceOf(RateLimitExceededError);        })

  });      ).rejects.toThrow(RateLimitExceededError);

    });

  it('shadowBanUser delegates to limiter', async () => {

    await service.shadowBanUser('user:sb', 3600);    it('should enforce registration rate limit (3 per hour)', async () => {

    expect(fake.applyShadowBan).toHaveBeenCalledWith('user:sb', 3600);      mockLimiter.checkLimit.mockResolvedValue({

  });        allowed: true,

        tokensRemaining: 2,

  it('resetLimit logs and calls limiter', async () => {        resetAt: new Date(Date.now() + 3600000),

    await service.resetLimit('user:reset');      });

    expect(fake.resetRateLimit).toHaveBeenCalledWith('user:reset');

    expect(logger.info).toHaveBeenCalled();      await rateLimitService.checkLimit({

  });        context: 'auth:register',

        identifier: '192.168.1.100',

  it('cleanup delegates to limiter', async () => {      });

    await service.cleanup();

    expect(fake.cleanup).toHaveBeenCalled();      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(

  });        expect.any(String),

});        expect.objectContaining({

          maxRequests: 3,
          windowMs: 60 * 60 * 1000,
        })
      );
    });

    it('should enforce password reset rate limit (3 per hour)', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 2,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'auth:password-reset',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 3,
          windowMs: 60 * 60 * 1000,
        })
      );
    });
  });

  describe('Content Creation Rate Limits', () => {
    it('should enforce post creation rate limit (10 per hour)', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 9,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'post:create',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 10,
          windowMs: 60 * 60 * 1000,
        })
      );
    });

    it('should enforce comment creation rate limit (30 per hour)', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 29,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'comment:create',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 30,
          windowMs: 60 * 60 * 1000,
        })
      );
    });

    it('should enforce reaction rate limit (100 per hour)', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 99,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'reaction:add',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 100,
        })
      );
    });
  });

  describe('Premium User Benefits', () => {
    it('should apply higher limits for premium users', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 19,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'post:create',
        identifier: 'user_premium',
        isPremiumUser: true,
      });

      // Premium users get 2x the base limit
      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 20, // 10 * 2
        })
      );
    });

    it('should not apply premium benefits to auth contexts', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 4,
        resetAt: new Date(Date.now() + 60000),
      });

      await rateLimitService.checkLimit({
        context: 'auth:login',
        identifier: '192.168.1.100',
        isPremiumUser: true,
      });

      // Auth limits should remain the same even for premium
      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 5, // Still 5, not doubled
        })
      );
    });
  });

  describe('Account Age Adjustments', () => {
    it('should apply stricter limits for new accounts', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 4,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'post:create',
        identifier: 'user_newbie',
        accountAge: 1, // 1 day old account
      });

      // New accounts (< 7 days) get 50% of base limit
      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 5, // 10 * 0.5
        })
      );
    });

    it('should apply normal limits for established accounts', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 9,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'post:create',
        identifier: 'user_veteran',
        accountAge: 365, // 1 year old account
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 10, // Full base limit
        })
      );
    });

    it('should gradually increase limits as account ages', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 7,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'post:create',
        identifier: 'user_intermediate',
        accountAge: 14, // 2 weeks old account
      });

      // Accounts 7-30 days get 75% of base limit
      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: expect.any(Number),
        })
      );
    });
  });

  describe('Custom Configuration', () => {
    it('should accept custom rate limit configuration', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 99,
        resetAt: new Date(Date.now() + 60000),
      });

      await rateLimitService.checkLimit({
        context: 'api:general',
        identifier: 'special_user',
        customConfig: {
          maxRequests: 100,
          windowMs: 60000,
        },
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 100,
          windowMs: 60000,
        })
      );
    });

    it('should merge custom config with base config', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 24,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'post:create',
        identifier: 'user_123',
        customConfig: {
          maxRequests: 25, // Override just maxRequests
        },
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          maxRequests: 25,
          windowMs: 60 * 60 * 1000, // Keep base windowMs
        })
      );
    });
  });

  describe('Search Rate Limits', () => {
    it('should enforce search query rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 59,
        resetAt: new Date(Date.now() + 60000),
      });

      await rateLimitService.checkLimit({
        context: 'search:query',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });

    it('should enforce user search rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 29,
        resetAt: new Date(Date.now() + 60000),
      });

      await rateLimitService.checkLimit({
        context: 'search:users',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });
  });

  describe('Upload Rate Limits', () => {
    it('should enforce upload init rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 9,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'upload:init',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });

    it('should enforce upload finalize rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 14,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'upload:finalize',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });
  });

  describe('Livestream Rate Limits', () => {
    it('should enforce livestream start rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 4,
        resetAt: new Date(Date.now() + 86400000),
      });

      await rateLimitService.checkLimit({
        context: 'livestream:start',
        identifier: 'user_streamer',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });

    it('should enforce livestream chat rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 49,
        resetAt: new Date(Date.now() + 60000),
      });

      await rateLimitService.checkLimit({
        context: 'livestream:chat',
        identifier: 'user_viewer',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });
  });

  describe('Social Interaction Rate Limits', () => {
    it('should enforce follow request rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 49,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'follow:request',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });

    it('should enforce message send rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 99,
        resetAt: new Date(Date.now() + 3600000),
      });

      await rateLimitService.checkLimit({
        context: 'message:send',
        identifier: 'user_123',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });

    it('should enforce report submit rate limit', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 4,
        resetAt: new Date(Date.now() + 86400000),
      });

      await rateLimitService.checkLimit({
        context: 'report:submit',
        identifier: 'user_reporter',
      });

      expect(mockLimiter.checkLimit).toHaveBeenCalled();
    });
  });

  describe('Rate Limit Reset', () => {
    it('should reset rate limit for identifier', async () => {
      const key = 'ratelimit:auth:login:192.168.1.100';
      await rateLimitService.resetLimit(key);

      expect(mockLimiter.resetRateLimit).toHaveBeenCalledWith(key);
    });

    it('should reset rate limit for user context', async () => {
      const key = 'ratelimit:post:create:user_123';
      await rateLimitService.resetLimit(key);

      expect(mockLimiter.resetRateLimit).toHaveBeenCalledWith(key);
    });
  });

  describe('Remaining Tokens Query', () => {
    it('should return remaining tokens for identifier', async () => {
      const mockResult = {
        allowed: true,
        remaining: 7,
        resetAt: new Date(),
        retryAfter: 0,
      };
      mockLimiter.getRateLimitStatus.mockResolvedValue(mockResult);

      const status = await rateLimitService.getStatus('post:create', 'user_123');

      expect(status.remaining).toBe(7);
      expect(mockLimiter.getRateLimitStatus).toHaveBeenCalledWith(
        'user_123',
        expect.any(Object)
      );
    });

    it('should return 0 when rate limit exhausted', async () => {
      const mockResult = {
        allowed: false,
        remaining: 0,
        resetAt: new Date(),
        retryAfter: 60,
      };
      mockLimiter.getRateLimitStatus.mockResolvedValue(mockResult);

      const status = await rateLimitService.getStatus('auth:login', '192.168.1.100');

      expect(status.remaining).toBe(0);
    });
  });

  describe('Concurrent Requests', () => {
    it('should handle concurrent rate limit checks', async () => {
      mockLimiter.checkLimit.mockResolvedValue({
        allowed: true,
        tokensRemaining: 5,
        resetAt: new Date(Date.now() + 60000),
      });

      const promises = Array.from({ length: 10 }, (_, i) =>
        rateLimitService.checkLimit({
          context: 'api:general',
          identifier: `user_${i}`,
        })
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(10);
      expect(mockLimiter.checkLimit).toHaveBeenCalledTimes(10);
    });

    it('should handle mixed allowed/rejected concurrent checks', async () => {
      let callCount = 0;
      mockLimiter.checkLimit.mockImplementation(async () => {
        callCount++;
        return {
          allowed: callCount % 2 === 1, // Alternate allowed/rejected
          tokensRemaining: callCount % 2 === 1 ? 1 : 0,
          resetAt: new Date(Date.now() + 60000),
        };
      });

      const promises = Array.from({ length: 6 }, () =>
        rateLimitService.checkLimit({
          context: 'comment:create',
          identifier: 'user_123',
        }).catch(e => e)
      );

      const results = await Promise.all(promises);

      const successful = results.filter((r: unknown) => !(r instanceof Error));
      const failed = results.filter((r: unknown) => r instanceof Error);

      expect(successful.length).toBe(3);
      expect(failed.length).toBe(3);
    });
  });
});
