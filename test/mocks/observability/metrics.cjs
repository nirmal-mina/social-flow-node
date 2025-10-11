// Use the global jest provided by the test environment. Do not re-import '@jest/globals'.
const client = { send: global.jest.fn().mockResolvedValue(undefined) };

const metricsService = {
  batchBuffer: [],
  client,
  putMetric: global.jest.fn().mockResolvedValue(undefined),
  recordLatency: global.jest.fn().mockResolvedValue(undefined),
  recordError: global.jest.fn().mockResolvedValue(undefined),
  recordCacheOperation: global.jest.fn().mockResolvedValue(undefined),
  recordCustomMetric: global.jest.fn().mockResolvedValue(undefined),
  flush: global.jest.fn().mockResolvedValue(undefined),
};

module.exports = { metricsService, metrics: { client } };
