import {
  BaseError,
  DomainError,
  ValidationError,
  InvariantViolationError,
  AuthError,
  UnauthorizedError,
  ForbiddenError,
  InvalidCredentialsError,
  TokenExpiredError,
  TokenInvalidError,
  MFARequiredError,
  NotFoundError,
  ConflictError,
  DuplicateResourceError,
  IdempotencyConflictError,
  RateLimitError,
  RateLimitExceededError,
  AbuseDetectedError,
  ModerationRejectedError,
  ContentTooLargeError,
  ExternalServiceError,
  TimeoutError,
  ServiceUnavailableError,
  InfrastructureError,
  DatabaseError,
  CacheError,
  QueueError,
  InternalServerError,
  isDomainError,
  isValidationError,
  isAuthError,
  isNotFoundError,
  isRateLimitError,
  isBaseError,
} from '@utils/errors';

// Utility to assert basic structure
function assertCommon(e: BaseError, code: string, status: number) {
  expect(e.name).toBe(e.constructor.name);
  expect(e.code).toBe(code);
  expect(e.statusCode).toBe(status);
  expect(typeof e.timestamp.toISOString()).toBe('string');
  const json = e.toJSON();
  expect(json.code).toBe(code);
  expect(json.statusCode).toBe(status);
}

describe('Error hierarchy', () => {
  test('DomainError basic contract', () => {
    const e = new DomainError('domain');
    assertCommon(e, 'DOMAIN_ERROR', 400);
    expect(isDomainError(e)).toBe(true);
  });

  test('ValidationError with fields', () => {
    const e = new ValidationError('invalid', { field: ['required'] });
    assertCommon(e, 'VALIDATION_ERROR', 400);
    expect(e.fields?.field).toEqual(['required']);
    expect(isValidationError(e)).toBe(true);
  });

  test('InvariantViolationError formats message', () => {
    const e = new InvariantViolationError('User', 'age > 0');
    expect(e.message).toContain('User: age > 0 violated');
  });

  test('Auth related errors type guards', () => {
    const positives = [
      new AuthError('auth'),
      new UnauthorizedError(),
      new InvalidCredentialsError(),
      new TokenExpiredError(),
      new TokenInvalidError(),
    ];
    positives.forEach(e => expect(isAuthError(e)).toBe(true));
    // Errors that should NOT be considered AuthError
    const negatives = [new ForbiddenError(), new MFARequiredError()];
    negatives.forEach(e => expect(isAuthError(e)).toBe(false));
  });

  test('NotFoundError includes resource info', () => {
    const e = new NotFoundError('Missing', 'User', '123');
    assertCommon(e, 'NOT_FOUND', 404);
    const json = e.toJSON();
    expect(json.resourceType).toBe('User');
    expect(json.resourceId).toBe('123');
    expect(isNotFoundError(e)).toBe(true);
  });

  test('Conflict variants', () => {
    assertCommon(new ConflictError('conflict'), 'CONFLICT', 409);
    const dup = new DuplicateResourceError('User', 'email', 'a@b.com');
    assertCommon(dup, 'DUPLICATE_RESOURCE', 409);
    const idem = new IdempotencyConflictError();
    assertCommon(idem, 'IDEMPOTENCY_CONFLICT', 409);
  });

  test('Rate limiting errors', () => {
    const r = new RateLimitError('slow', 5);
    assertCommon(r, 'RATE_LIMIT_EXCEEDED', 429);
    expect(r.retryAfter).toBe(5);
    const rx = new RateLimitExceededError('slow');
    assertCommon(rx, 'RATE_LIMIT_EXCEEDED', 429);
    expect(isRateLimitError(r)).toBe(true);
  });

  test('Abuse and moderation errors', () => {
    const abuse = new AbuseDetectedError('spam');
    assertCommon(abuse, 'ABUSE_DETECTED', 429);
    const mod = new ModerationRejectedError('policy');
    assertCommon(mod, 'MODERATION_REJECTED', 451);
  });

  test('ContentTooLargeError includes sizes', () => {
    const e = new ContentTooLargeError(10, 15);
    assertCommon(e, 'CONTENT_TOO_LARGE', 413);
    const json = e.toJSON();
    expect(json.maxSize).toBe(10);
    expect(json.actualSize).toBe(15);
  });

  test('External service errors wrap original error', () => {
    const orig = new Error('boom');
    const e = new ExternalServiceError('Stripe', 'failure', orig);
    assertCommon(e, 'EXTERNAL_SERVICE_ERROR', 502);
    const json = e.toJSON();
    expect(json.serviceName).toBe('Stripe');
    expect(json.originalError).toBe('boom');
  });

  test('Timeout & ServiceUnavailable', () => {
    assertCommon(new TimeoutError('API', 1000), 'TIMEOUT', 504);
    assertCommon(new ServiceUnavailableError('DB'), 'SERVICE_UNAVAILABLE', 503);
  });

  test('Infrastructure error family', () => {
    assertCommon(new InfrastructureError('infra'), 'INFRASTRUCTURE_ERROR', 500);
    assertCommon(new DatabaseError('db'), 'DATABASE_ERROR', 500);
    assertCommon(new CacheError('cache'), 'CACHE_ERROR', 500);
    assertCommon(new QueueError('queue'), 'QUEUE_ERROR', 500);
  });

  test('InternalServerError default message', () => {
    const e = new InternalServerError();
    assertCommon(e, 'INTERNAL_SERVER_ERROR', 500);
    expect(e.message).toBe('An unexpected error occurred');
  });

  test('isBaseError works', () => {
    const e = new InternalServerError();
    expect(isBaseError(e)).toBe(true);
    expect(isBaseError(new Error('x'))).toBe(false);
  });
});
