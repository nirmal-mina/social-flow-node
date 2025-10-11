// A richer mock that matches the MetricsService shape used in tests.
const batchBuffer: any[] = [];
const client = { send: jest.fn().mockResolvedValue({}) };

export const metrics = {
  increment: jest.fn(),
  histogram: jest.fn(),
  recordLatency: jest.fn(),
  recordCustomMetric: jest.fn(),
};

export const metricsService: any = {
  // internals expected by tests
  batchBuffer,
  batchSize: 100,
  client,

  // public API
  putMetric: jest.fn(async (name: string, value: number, unit: string, dims?: any) => {
    batchBuffer.push({ name, value, unit, dims });
    // flush if over size
    if (batchBuffer.length >= metricsService.batchSize) {
      await metricsService.flush();
    }
  }),
  recordCacheOperation: jest.fn(async (hit: boolean, op: string) => {
    // no-op
  }),
  recordLatency: jest.fn(async (op: string, ms: number, threshold?: number) => {
    await metricsService.putMetric('APILatency', ms, 'Milliseconds', { Operation: op });
  }),
  recordError: jest.fn(async (op: string, errorType: string) => {
    await metricsService.putMetric('APIErrors', 1, 'Count', { Operation: op, ErrorType: errorType });
  }),
  recordCustomMetric: jest.fn(),
  increment: jest.fn(),
  histogram: jest.fn(),

  flush: jest.fn(async () => {
    // simulate sending via client
    const items = batchBuffer.splice(0, batchBuffer.length);
    try {
      await client.send({ items });
    } catch (e) {
      // swallow
      throw e;
    }
  }),
};

// Provide a single default export that contains both named pieces so require() consumers get the same shape
export default { metricsService, metrics };
