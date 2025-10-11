// Safe lazy loading of AWS X-Ray so dev/test environments without the dependency don't fail compilation.
// We intentionally avoid a static import to prevent TS resolution errors when the package isn't installed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let AWSXRay: any = {
  getSegment: () => null,
  captureAWS: () => undefined,
  middleware: { setSamplingRules: () => undefined },
};
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  AWSXRay = require('aws-xray-sdk-core');
} catch {
  // noop – tracing disabled silently
}
import { config } from '@config/index.js';

/**
 * X-Ray tracing configuration
 * Captures AWS SDK calls and HTTP requests automatically
 */

// Enable X-Ray only in production or staging (NEVER in test to keep unit tests deterministic)
const xrayEnabled = ['production', 'staging'].includes(config.nodeEnv);

if (xrayEnabled) {
  try {
    // Capture all AWS SDK calls lazily to avoid importing during tests
    // eslint-disable-next-line @typescript-eslint/no-var-requires -- dynamic import for optional dependency
    AWSXRay.captureAWS(require('aws-sdk'));

    // Guard sampling rule setup: some sdk versions are strict about allowed attributes
    try {
      AWSXRay.middleware.setSamplingRules({
        version: 2,
        rules: [
          {
            description: 'Sample traces (prod lower rate)',
            // Only include attributes known to be accepted broadly
            http_method: '*',
            url_path: '*',
            fixed_target: 1,
            rate: config.nodeEnv === 'production' ? 0.1 : 0.5,
          },
        ],
        default: {
          fixed_target: 1,
          rate: 0.05,
        },
      });
    } catch (samplingErr) {
      // Fail open: tracing is optional, never break application/tests
      // eslint-disable-next-line no-console
      console.warn('[tracing] Sampling rules setup skipped:', (samplingErr as Error).message);
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('[tracing] Initialization failed, continuing without X-Ray:', (err as Error).message);
  }
}

export interface TraceContext {
  traceId?: string;
  segmentId?: string;
}

/**
 * Start a new subsegment for custom tracing
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function startSubsegment(name: string): any | null {
  if (!xrayEnabled) return null;

  const segment = AWSXRay.getSegment();
  if (!segment) return null;

  return segment.addNewSubsegment(name);
}

/**
 * Close a subsegment
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function closeSubsegment(subsegment: any | null): void {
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
  // Support both legacy (target, key, descriptor) and potential future decorator forms where descriptor may be undefined
  return function (target: any, propertyKey: string, descriptor?: PropertyDescriptor): PropertyDescriptor | void {
    const name = subsegmentName || propertyKey;

    // If descriptor is missing, fallback to defining the property directly (best-effort)
    if (!descriptor) {
      const originalMethod = target[propertyKey];
      if (typeof originalMethod !== 'function') return; // Nothing to wrap

      const wrapped = async function (this: unknown, ...args: unknown[]) {
        const subsegment = startSubsegment(name);
        try {
          const result = await originalMethod.apply(this, args);
          closeSubsegment(subsegment);
          return result;
        } catch (error) {
          if (subsegment && error instanceof Error) subsegment.addError(error);
          closeSubsegment(subsegment);
          throw error;
        }
      };

      Object.defineProperty(target, propertyKey, {
        value: wrapped,
        configurable: true,
        writable: true,
      });
      return; // No descriptor to return in this pathway
    }

    const originalMethod = descriptor.value as (...args: unknown[]) => unknown;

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
