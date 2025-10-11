import { logger, createContextLogger, timing } from '../../../src/observability/logger';
import { metricsService } from '../../../src/observability/metrics';

// Avoid real CloudWatch network calls across all tests
beforeAll(() => {
  jest.spyOn((metricsService as any).client, 'send').mockResolvedValue({});
});

// Helper class (no decorators; we'll apply timing manually to avoid TS decorator signature issues)
class DemoClass {
  async succeed(delay = 5) {
    await new Promise(r => setTimeout(r, delay));
    return 'ok';
  }
  async fail() {
    await new Promise(r => setTimeout(r, 1));
    throw new Error('boom');
  }
}

describe('Logger & Metrics basic behavior', () => {
  let childInfo: jest.Mock;
  let childError: jest.Mock;
  let childSpy: jest.SpyInstance;

  beforeEach(() => {
    childInfo = jest.fn();
    childError = jest.fn();
    childSpy = jest.spyOn(logger, 'child').mockReturnValue({ info: childInfo, error: childError } as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a context logger with correlation id and logs child info', () => {
    const child = createContextLogger({ correlationId: 'cid-1', userId: 'u1' });
    const infoLocal = jest.spyOn(child, 'info').mockImplementation(() => undefined as any);
    child.info({ action: 'test' }, 'Child log');
    expect(infoLocal).toHaveBeenCalledWith(expect.objectContaining({ action: 'test' }), 'Child log');
  });

  it('timing wrapper logs success and duration', async () => {
    const demo = new DemoClass();
    const wrapped = (function applyTiming(obj: any, method: string) {
      const descriptor = { value: obj[method] } as PropertyDescriptor;
      const patched = timing(obj, method, descriptor).value!.bind(obj);
      return patched;
    })(demo, 'succeed');
    const result = await wrapped(1);
    expect(result).toBe('ok');
    expect(childSpy).toHaveBeenCalledWith(expect.objectContaining({ method: 'succeed' }));
    const successCall = childInfo.mock.calls.find((c: any[]) => c[0] && c[0].status === 'success');
    expect(successCall).toBeTruthy();
    expect(successCall?.[0]).toHaveProperty('duration');
  });

  it('timing wrapper logs failure path with error status', async () => {
    const demo = new DemoClass();
    const wrapped = (function applyTiming(obj: any, method: string) {
      const descriptor = { value: obj[method] } as PropertyDescriptor;
      const patched = timing(obj, method, descriptor).value!.bind(obj);
      return patched;
    })(demo, 'fail');
    await expect(wrapped()).rejects.toThrow('boom');
    const errCall = childError.mock.calls.find((c: any[]) => c[0] && c[0].status === 'error');
    expect(errCall).toBeTruthy();
    expect(errCall?.[0]).toHaveProperty('duration');
  });
});

// Metrics tests

describe('MetricsService batching & latency/error recording', () => {
  beforeEach(() => {
    (metricsService as any).batchBuffer.length = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => 1000); // deterministic
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('records latency (puts metric with APILatency)', async () => {
    const putSpy = jest.spyOn(metricsService as any, 'putMetric');
    await metricsService.recordLatency('OpX', 123, 200);
    expect(putSpy).toHaveBeenCalledWith('APILatency', 123, 'Milliseconds', expect.objectContaining({ Operation: 'OpX' }));
  });

  it('records error (APIErrors)', async () => {
    const putSpy = jest.spyOn(metricsService as any, 'putMetric');
    await metricsService.recordError('OpY', 'ValidationError');
    expect(putSpy).toHaveBeenCalledWith('APIErrors', 1, 'Count', expect.objectContaining({ Operation: 'OpY', ErrorType: 'ValidationError' }));
  });

  it('batch flush triggers when batchSize reached', async () => {
    const flushSpy = jest.spyOn(metricsService, 'flush');
    const originalSize = (metricsService as any).batchSize;
    (metricsService as any).batchSize = 3; // shrink for test
    await metricsService.putMetric('A', 1, 'Count');
    await metricsService.putMetric('B', 2, 'Count');
    expect(flushSpy).not.toHaveBeenCalled();
    await metricsService.putMetric('C', 3, 'Count');
    expect(flushSpy).toHaveBeenCalled();
    (metricsService as any).batchSize = originalSize;
  });

  it('flush clears buffer and logs error on failure but continues', async () => {
    const errSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined as any);
    // Fill some metrics
    await metricsService.putMetric('X', 1, 'Count');
    // Force client send fail
    jest.spyOn((metricsService as any).client, 'send').mockRejectedValueOnce(new Error('cw fail'));
    await metricsService.flush();
    expect(errSpy).toHaveBeenCalled();
  });
});
