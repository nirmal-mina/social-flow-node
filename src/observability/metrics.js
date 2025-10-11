// Lightweight metrics shim used for .js imports in tests to avoid circular
// module resolution. This provides no-op implementations of the public API.

const noop = async () => undefined;

// Provide a client with a send method so tests can spyOn it (metricsService.client.send)
const client = {
	send: async () => ({})
};

export const metricsService = {
	client,
	putMetric: noop,
	flush: noop,
	increment: noop,
	histogram: noop,
	recordLatency: noop,
	recordError: noop,
	recordCacheOperation: noop,
	recordDynamoDBOperation: noop,
	recordQueueProcessing: noop,
	recordVideoJobStatus: noop,
	recordModerationAction: noop,
	recordRecommendationRequest: noop,
	recordCustomMetric: noop,
	shutdown: noop,
};

export const metrics = metricsService;

export function trackMetrics(_metricName) {
	return function (_target, _propertyKey, descriptor) {
		return descriptor;
	};
}

export default metricsService;
