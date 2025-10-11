/**
 * Error Hierarchy for Social Flow Backend
 * Provides type-safe error handling across all layers
 */

// Base Error Class
export abstract class BaseError extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;
  readonly timestamp: Date;
  readonly context: Record<string, unknown> | undefined;

  constructor(message: string, context?: Record<string, unknown>) {
    super(message);
    this.name = this.constructor.name;
    this.timestamp = new Date();
    if (context) {
      this.context = context;
    }
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      timestamp: this.timestamp.toISOString(),
      context: this.context,
    };
  }
}

// Domain Errors
export class DomainError extends BaseError {
  override readonly code = 'DOMAIN_ERROR';
  override readonly statusCode = 400;
}

export class ValidationError extends BaseError {
  override readonly code = 'VALIDATION_ERROR';
  override readonly statusCode = 400;
  readonly fields: Record<string, string[]> | undefined;

  constructor(message: string, fields?: Record<string, string[]>, context?: Record<string, unknown>) {
    super(message, context);
    if (fields) {
      this.fields = fields;
    }
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      fields: this.fields,
    };
  }
}

export class InvariantViolationError extends BaseError {
  override readonly code = 'INVARIANT_VIOLATION';
  override readonly statusCode = 400;

  constructor(entityName: string, invariant: string, context?: Record<string, unknown>) {
    super(`${entityName}: ${invariant} violated`, context);
  }
}

// Auth Errors
export class AuthError extends BaseError {
  override readonly code = 'AUTH_ERROR';
  override readonly statusCode = 401;
}

export class UnauthorizedError extends BaseError {
  override readonly code = 'UNAUTHORIZED';
  override readonly statusCode = 401;

  constructor(message = 'Authentication required', context?: Record<string, unknown>) {
    super(message, context);
  }
}

export class ForbiddenError extends BaseError {
  override readonly code = 'FORBIDDEN';
  override readonly statusCode = 403;

  constructor(message = 'Access denied', context?: Record<string, unknown>) {
    super(message, context);
  }
}

export class InvalidCredentialsError extends BaseError {
  override readonly code = 'INVALID_CREDENTIALS';
  override readonly statusCode = 401;

  constructor(message = 'Invalid credentials', context?: Record<string, unknown>) {
    super(message, context);
  }
}

export class TokenExpiredError extends BaseError {
  override readonly code = 'TOKEN_EXPIRED';
  override readonly statusCode = 401;

  constructor(message = 'Token has expired', context?: Record<string, unknown>) {
    super(message, context);
  }
}

export class TokenInvalidError extends BaseError {
  override readonly code = 'TOKEN_INVALID';
  override readonly statusCode = 401;

  constructor(message = 'Token is invalid', context?: Record<string, unknown>) {
    super(message, context);
  }
}

export class MFARequiredError extends BaseError {
  override readonly code = 'MFA_REQUIRED';
  override readonly statusCode = 403;

  constructor(message = 'Multi-factor authentication required', context?: Record<string, unknown>) {
    super(message, context);
  }
}

// Resource Errors
export class NotFoundError extends BaseError {
  override readonly code = 'NOT_FOUND';
  override readonly statusCode = 404;
  readonly resourceType: string | undefined;
  readonly resourceId: string | undefined;

  constructor(
    message: string,
    resourceType?: string,
    resourceId?: string,
    context?: Record<string, unknown>
  ) {
    super(message, context);
    if (resourceType) this.resourceType = resourceType;
    if (resourceId) this.resourceId = resourceId;
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      resourceType: this.resourceType,
      resourceId: this.resourceId,
    };
  }
}

export class ConflictError extends BaseError {
  override readonly code = 'CONFLICT';
  override readonly statusCode = 409;
}

export class DuplicateResourceError extends BaseError {
  override readonly code = 'DUPLICATE_RESOURCE';
  override readonly statusCode = 409;

  constructor(resourceType: string, field: string, value: string, context?: Record<string, unknown>) {
    super(`${resourceType} with ${field}='${value}' already exists`, context);
  }
}

export class IdempotencyConflictError extends BaseError {
  override readonly code = 'IDEMPOTENCY_CONFLICT';
  override readonly statusCode = 409;

  constructor(
    message = 'Idempotent request conflict: different parameters for same key',
    context?: Record<string, unknown>
  ) {
    super(message, context);
  }
}

// Rate Limiting & Abuse
export class RateLimitError extends BaseError {
  override readonly code = 'RATE_LIMIT_EXCEEDED';
  override readonly statusCode = 429;
  readonly retryAfter: number | undefined;

  constructor(
    message = 'Rate limit exceeded',
    retryAfter?: number,
    context?: Record<string, unknown>
  ) {
    super(message, context);
    if (retryAfter !== undefined) this.retryAfter = retryAfter;
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      retryAfter: this.retryAfter,
    };
  }
}

// Alias for consistency
export class RateLimitExceededError extends RateLimitError {}

export class AbuseDetectedError extends BaseError {
  override readonly code = 'ABUSE_DETECTED';
  override readonly statusCode = 429;
  readonly reason: string;

  constructor(reason: string, context?: Record<string, unknown>) {
    super('Abusive behavior detected', context);
    this.reason = reason;
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      reason: this.reason,
    };
  }
}

// Content Moderation
export class ModerationRejectedError extends BaseError {
  override readonly code = 'MODERATION_REJECTED';
  override readonly statusCode = 451; // Unavailable For Legal Reasons
  readonly reason: string;

  constructor(reason: string, context?: Record<string, unknown>) {
    super('Content rejected by moderation', context);
    this.reason = reason;
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      reason: this.reason,
    };
  }
}

export class ContentTooLargeError extends BaseError {
  override readonly code = 'CONTENT_TOO_LARGE';
  override readonly statusCode = 413;
  readonly maxSize: number;
  readonly actualSize: number;

  constructor(maxSize: number, actualSize: number, context?: Record<string, unknown>) {
    super(`Content size ${actualSize} exceeds maximum ${maxSize}`, context);
    this.maxSize = maxSize;
    this.actualSize = actualSize;
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      maxSize: this.maxSize,
      actualSize: this.actualSize,
    };
  }
}

// External Service Errors
export class ExternalServiceError extends BaseError {
  override readonly code = 'EXTERNAL_SERVICE_ERROR';
  override readonly statusCode = 502;
  readonly serviceName: string;
  readonly originalError: Error | undefined;

  constructor(serviceName: string, message: string, originalError?: Error, context?: Record<string, unknown>) {
    super(`${serviceName}: ${message}`, context);
    this.serviceName = serviceName;
    if (originalError) this.originalError = originalError;
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      serviceName: this.serviceName,
      originalError: this.originalError?.message,
    };
  }
}

export class TimeoutError extends BaseError {
  override readonly code = 'TIMEOUT';
  override readonly statusCode = 504;

  constructor(serviceName: string, timeoutMs: number, context?: Record<string, unknown>) {
    super(`${serviceName}: Operation timed out after ${timeoutMs}ms`, context);
  }
}

export class ServiceUnavailableError extends BaseError {
  override readonly code = 'SERVICE_UNAVAILABLE';
  override readonly statusCode = 503;

  constructor(serviceName: string, message?: string, context?: Record<string, unknown>) {
    super(`${serviceName}: ${message || 'Service temporarily unavailable'}`, context);
  }
}

// Infrastructure Errors
export class InfrastructureError extends BaseError {
  override readonly code = 'INFRASTRUCTURE_ERROR';
  override readonly statusCode = 500;
}

export class DatabaseError extends BaseError {
  override readonly code = 'DATABASE_ERROR';
  override readonly statusCode = 500;

  constructor(message: string, originalError?: Error, context?: Record<string, unknown>) {
    super(message, { ...context, originalError: originalError?.message });
  }
}

export class CacheError extends BaseError {
  override readonly code = 'CACHE_ERROR';
  override readonly statusCode = 500;

  constructor(message: string, originalError?: Error, context?: Record<string, unknown>) {
    super(message, { ...context, originalError: originalError?.message });
  }
}

export class QueueError extends BaseError {
  override readonly code = 'QUEUE_ERROR';
  override readonly statusCode = 500;

  constructor(message: string, originalError?: Error, context?: Record<string, unknown>) {
    super(message, { ...context, originalError: originalError?.message });
  }
}

// Internal Server Error
export class InternalServerError extends BaseError {
  override readonly code = 'INTERNAL_SERVER_ERROR';
  override readonly statusCode = 500;

  constructor(message = 'An unexpected error occurred', context?: Record<string, unknown>) {
    super(message, context);
  }
}

// Type guard utilities
export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}

export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}

export function isAuthError(error: unknown): error is AuthError {
  if (error && typeof error === 'object') {
    const anyErr = error as any;
    // Treat any 401-class authentication error codes as auth errors for guard convenience
    return [
      'AUTH_ERROR',
      'UNAUTHORIZED',
      'INVALID_CREDENTIALS',
      'TOKEN_EXPIRED',
      'TOKEN_INVALID'
    ].includes(anyErr.code);
  }
  return false;
}

export function isNotFoundError(error: unknown): error is NotFoundError {
  return error instanceof NotFoundError;
}

export function isRateLimitError(error: unknown): error is RateLimitError {
  return error instanceof RateLimitError;
}

export function isBaseError(error: unknown): error is BaseError {
  return error instanceof BaseError;
}
