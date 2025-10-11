import { CloudWatchClient, PutMetricDataCommand } from '@aws-sdk/client-cloudwatch';
import type { MetricDatum, StandardUnit } from '@aws-sdk/client-cloudwatch';

import { config } from '@config/index.js';
import { logger } from './logger.js';

/**
 * CloudWatch Metrics Service using Embedded Metric Format (EMF)
 * Provides high-performance metric publishing with automatic aggregation
 */
export class MetricsService {
  private readonly client: CloudWatchClient;
  private readonly namespace = 'SocialFlow';
  private readonly batchBuffer: MetricDatum[] = [];
  private readonly batchSize = 20;
  private flushTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.client = new CloudWatchClient({ region: config.region });
  }

  /**
   * Put a single metric (will be batched automatically)
   */
  async putMetric(
    metricName: string,
    value: number,
    unit: StandardUnit = 'Count',
    dimensions?: Record<string, string>,
  ): Promise<void> {
    const metric: MetricDatum = {
      MetricName: metricName,
      Value: value,
      Unit: unit,
      Timestamp: new Date(),
      Dimensions: dimensions
        ? Object.entries(dimensions).map(([name, value]) => ({ Name: name, Value: value }))
        : undefined,
    };

    this.batchBuffer.push(metric);

    if (this.batchBuffer.length >= this.batchSize) {
      await this.flush();
    } else if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => void this.flush(), 5000);
    }
  }

  /**
   * Flush all buffered metrics
   */
  async flush(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.batchBuffer.length === 0) return;

    const metricsToSend = this.batchBuffer.splice(0, this.batchSize);

    try {
      await this.client.send(
        new PutMetricDataCommand({
          Namespace: this.namespace,
          MetricData: metricsToSend,
        }),
      );
    } catch (error) {
      logger.error({ error, metricCount: metricsToSend.length }, 'Failed to publish metrics');
    }
  }

  /**
   * Increment a counter metric by 1 (backwards compatibility helper)
   */
  async increment(metricName: string, dimensions?: Record<string, string>): Promise<void> {
    await this.putMetric(metricName, 1, 'Count', dimensions);
  }

  /**
   * Record a histogram value (backwards compatibility helper)
   */
  async histogram(metricName: string, value: number, dimensions?: Record<string, string>): Promise<void> {
    await this.putMetric(metricName, value, 'None', dimensions);
  }

  /**
   * Record API latency
   */
  async recordLatency(operation: string, latencyMs: number, statusCode?: number): Promise<void> {
    await this.putMetric('APILatency', latencyMs, 'Milliseconds', {
      Operation: operation,
      ...(statusCode && { StatusCode: String(statusCode) }),
    });
  }

  /**
   * Record API error
   */
  async recordError(operation: string, errorType: string): Promise<void> {
    await this.putMetric('APIErrors', 1, 'Count', {
      Operation: operation,
      ErrorType: errorType,
    });
  }

  /**
   * Record cache hit/miss
   */
  async recordCacheOperation(hit: boolean, operation: string): Promise<void> {
    await this.putMetric(hit ? 'CacheHit' : 'CacheMiss', 1, 'Count', {
      Operation: operation,
    });
  }

  /**
   * Record DynamoDB operation
   */
  async recordDynamoDBOperation(tableName: string, operation: string, success: boolean): Promise<void> {
    await this.putMetric('DynamoDBOperation', 1, 'Count', {
      TableName: tableName,
      Operation: operation,
      Status: success ? 'Success' : 'Failure',
    });
  }

  /**
   * Record queue message processing
   */
  async recordQueueProcessing(queueName: string, success: boolean, processingTimeMs: number): Promise<void> {
    await this.putMetric('QueueProcessing', 1, 'Count', {
      QueueName: queueName,
      Status: success ? 'Success' : 'Failure',
    });

    await this.putMetric('QueueProcessingTime', processingTimeMs, 'Milliseconds', {
      QueueName: queueName,
    });
  }

  /**
   * Record video job status
   */
  async recordVideoJobStatus(status: string): Promise<void> {
    await this.putMetric('VideoJobs', 1, 'Count', {
      Status: status,
    });
  }

  /**
   * Record moderation action
   */
  async recordModerationAction(action: string, contentType: string): Promise<void> {
    await this.putMetric('ModerationActions', 1, 'Count', {
      Action: action,
      ContentType: contentType,
    });
  }

  /**
   * Record recommendation request
   */
  async recordRecommendationRequest(algorithm: string, resultCount: number): Promise<void> {
    await this.putMetric('RecommendationRequests', 1, 'Count', {
      Algorithm: algorithm,
    });

    await this.putMetric('RecommendationResults', resultCount, 'Count', {
      Algorithm: algorithm,
    });
  }

  /**
   * Record custom business metric
   */
  async recordCustomMetric(metricName: string, value: number, dimensions?: Record<string, string>): Promise<void> {
    await this.putMetric(metricName, value, 'Count', dimensions);
  }

  /**
   * Graceful shutdown - flush remaining metrics
   */
  async shutdown(): Promise<void> {
    await this.flush();
  }
}

// Singleton instance
export const metricsService = new MetricsService();

// Backwards compatibility export
export const metrics = metricsService;

// Metrics decorator for automatic timing and error tracking
export function trackMetrics(metricName: string) {
  return function (target: unknown, propertyKey: string, descriptor: PropertyDescriptor): PropertyDescriptor {
    const originalMethod = descriptor.value as (...args: unknown[]) => unknown;

    descriptor.value = async function (this: unknown, ...args: unknown[]): Promise<unknown> {
      const start = Date.now();

      try {
        const result = await originalMethod.apply(this, args);
        const duration = Date.now() - start;
        await metricsService.recordLatency(metricName, duration);
        return result;
      } catch (error) {
        const duration = Date.now() - start;
        await metricsService.recordLatency(metricName, duration);
        await metricsService.recordError(metricName, error instanceof Error ? error.name : 'UnknownError');
        throw error;
      }
    };

    return descriptor;
  };
}
