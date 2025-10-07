import pino from 'pino';
import { config } from '@config/index.js';

// Create structured logger with correlation ID support
export const logger = pino({
  level: config.logLevel,
  formatters: {
    level: (label) => {
      return { level: label.toUpperCase() };
    },
    bindings: (bindings) => {
      return {
        pid: bindings.pid,
        hostname: bindings.hostname,
        service: 'social-flow-backend',
        environment: config.nodeEnv,
      };
    },
  },
  serializers: {
    err: pino.stdSerializers.err,
    error: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  ...(config.nodeEnv === 'development' && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    },
  }),
});

// Logger with request context
export interface LoggerContext {
  correlationId?: string;
  userId?: string;
  operation?: string;
  [key: string]: unknown;
}

export function createContextLogger(context: LoggerContext): pino.Logger {
  return logger.child(context);
}

// Performance timing decorator
export function timing(target: unknown, propertyKey: string, descriptor: PropertyDescriptor): PropertyDescriptor {
  const originalMethod = descriptor.value as (...args: unknown[]) => unknown;

  descriptor.value = async function (this: unknown, ...args: unknown[]): Promise<unknown> {
    const start = Date.now();
    const contextLogger = logger.child({ method: propertyKey });

    try {
      const result = await originalMethod.apply(this, args);
      const duration = Date.now() - start;
      contextLogger.info({ duration, status: 'success' }, `${propertyKey} completed`);
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      contextLogger.error({ duration, status: 'error', error }, `${propertyKey} failed`);
      throw error;
    }
  };

  return descriptor;
}

// Export base logger for simple use cases
export { pino };
