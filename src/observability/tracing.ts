import AWSXRay from 'aws-xray-sdk-core';
import { config } from '@config/index.js';

/**
 * X-Ray tracing configuration
 * Captures AWS SDK calls and HTTP requests automatically
 */

// Enable X-Ray in production and staging
const xrayEnabled = config.nodeEnv !== 'development';

if (xrayEnabled) {
  // Capture all AWS SDK calls
  AWSXRay.captureAWS(require('aws-sdk'));

  // Set sampling rules for cost optimization
  AWSXRay.middleware.setSamplingRules({
    version: 2,
    rules: [
      {
        description: 'Sample all traces in staging/prod',
        service_name: '*',
        http_method: '*',
        url_path: '*',
        fixed_target: 1,
        rate: config.nodeEnv === 'production' ? 0.1 : 0.5, // 10% in prod, 50% in staging
      },
    ],
    default: {
      fixed_target: 1,
      rate: 0.05,
    },
  });
}

export interface TraceContext {
  traceId?: string;
  segmentId?: string;
}

/**
 * Start a new subsegment for custom tracing
 */
export function startSubsegment(name: string): AWSXRay.Subsegment | null {
  if (!xrayEnabled) return null;

  const segment = AWSXRay.getSegment();
  if (!segment) return null;

  return segment.addNewSubsegment(name);
}

/**
 * Close a subsegment
 */
export function closeSubsegment(subsegment: AWSXRay.Subsegment | null): void {
  if (subsegment) {
    subsegment.close();
  }
}

/**
 * Add annotation to current segment (indexed, searchable)
 */
export function addAnnotation(key: string, value: string | number | boolean): void {
  if (!xrayEnabled) return;

  const segment = AWSXRay.getSegment();
  if (segment) {
    segment.addAnnotation(key, value);
  }
}

/**
 * Add metadata to current segment (not indexed)
 */
export function addMetadata(key: string, value: unknown, namespace?: string): void {
  if (!xrayEnabled) return;

  const segment = AWSXRay.getSegment();
  if (segment) {
    segment.addMetadata(key, value, namespace);
  }
}

/**
 * Trace decorator for automatic instrumentation
 */
export function trace(subsegmentName?: string) {
  return function (target: unknown, propertyKey: string, descriptor: PropertyDescriptor): PropertyDescriptor {
    const originalMethod = descriptor.value as (...args: unknown[]) => unknown;
    const name = subsegmentName || propertyKey;

    descriptor.value = async function (this: unknown, ...args: unknown[]): Promise<unknown> {
      const subsegment = startSubsegment(name);

      try {
        const result = await originalMethod.apply(this, args);
        closeSubsegment(subsegment);
        return result;
      } catch (error) {
        if (subsegment && error instanceof Error) {
          subsegment.addError(error);
        }
        closeSubsegment(subsegment);
        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * Capture async function with X-Ray
 */
export async function captureAsync<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const subsegment = startSubsegment(name);

  try {
    const result = await fn();
    closeSubsegment(subsegment);
    return result;
  } catch (error) {
    if (subsegment && error instanceof Error) {
      subsegment.addError(error);
    }
    closeSubsegment(subsegment);
    throw error;
  }
}

/**
 * Get current trace context
 */
export function getTraceContext(): TraceContext {
  if (!xrayEnabled) return {};

  const segment = AWSXRay.getSegment();
  if (!segment) return {};

  return {
    traceId: segment.trace_id,
    segmentId: segment.id,
  };
}

export { AWSXRay };
