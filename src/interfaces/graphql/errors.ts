/**
 * GraphQL Error Formatting
 * 
 * Standardizes error responses and maps application errors to GraphQL errors.
 * Provides user-friendly error messages while logging detailed errors for debugging.
 */

import { GraphQLError, GraphQLFormattedError } from 'graphql';
import { logger } from '../../observability/logger';
import { ApiError } from '../../utils/errors';

export interface CustomGraphQLError extends GraphQLFormattedError {
  extensions: {
    code: string;
    statusCode?: number;
    details?: any;
    timestamp: string;
  };
}

/**
 * Format GraphQL errors for client responses
 */
export function formatError(error: GraphQLError): CustomGraphQLError {
  const timestamp = new Date().toISOString();

  // Extract original error
  const originalError = error.originalError;

  // Log error for debugging
  logger.error('GraphQL error', {
    message: error.message,
    path: error.path,
    locations: error.locations,
    originalError,
    extensions: error.extensions,
  });

  // Handle known application errors
  if (originalError instanceof ApiError) {
    return {
      message: originalError.message,
      locations: error.locations,
      path: error.path,
      extensions: {
        code: originalError.code,
        statusCode: originalError.statusCode,
        details: originalError.details,
        timestamp,
      },
    };
  }

  // Handle authentication errors
  if (
    error.message.includes('Authentication required') ||
    error.message.includes('Unauthorized')
  ) {
    return {
      message: 'Authentication required',
      locations: error.locations,
      path: error.path,
      extensions: {
        code: 'UNAUTHENTICATED',
        statusCode: 401,
        timestamp,
      },
    };
  }

  // Handle authorization errors
  if (
    error.message.includes('Permission denied') ||
    error.message.includes('Forbidden') ||
    error.message.includes('requires') ||
    error.message.includes('subscription')
  ) {
    return {
      message: error.message,
      locations: error.locations,
      path: error.path,
      extensions: {
        code: 'FORBIDDEN',
        statusCode: 403,
        timestamp,
      },
    };
  }

  // Handle validation errors
  if (
    error.message.includes('Invalid') ||
    error.message.includes('must be') ||
    error.message.includes('required')
  ) {
    return {
      message: error.message,
      locations: error.locations,
      path: error.path,
      extensions: {
        code: 'BAD_USER_INPUT',
        statusCode: 400,
        timestamp,
      },
    };
  }

  // Handle not found errors
  if (
    error.message.includes('not found') ||
    error.message.includes('does not exist')
  ) {
    return {
      message: error.message,
      locations: error.locations,
      path: error.path,
      extensions: {
        code: 'NOT_FOUND',
        statusCode: 404,
        timestamp,
      },
    };
  }

  // Handle rate limit errors
  if (error.message.includes('rate limit') || error.message.includes('too many')) {
    return {
      message: 'Rate limit exceeded. Please try again later.',
      locations: error.locations,
      path: error.path,
      extensions: {
        code: 'RATE_LIMIT_EXCEEDED',
        statusCode: 429,
        timestamp,
      },
    };
  }

  // Handle query complexity errors
  if (error.message.includes('complex')) {
    return {
      message: error.message,
      locations: error.locations,
      path: error.path,
      extensions: {
        code: 'QUERY_TOO_COMPLEX',
        statusCode: 400,
        timestamp,
      },
    };
  }

  // Default internal server error
  // Don't expose internal error details to clients
  return {
    message: 'An unexpected error occurred',
    locations: error.locations,
    path: error.path,
    extensions: {
      code: 'INTERNAL_SERVER_ERROR',
      statusCode: 500,
      timestamp,
    },
  };
}

/**
 * Create a GraphQL error with custom extensions
 */
export function createGraphQLError(
  message: string,
  code: string,
  statusCode: number = 400,
  details?: any
): GraphQLError {
  return new GraphQLError(message, {
    extensions: {
      code,
      statusCode,
      details,
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Authentication error
 */
export function authenticationError(message: string = 'Authentication required'): GraphQLError {
  return createGraphQLError(message, 'UNAUTHENTICATED', 401);
}

/**
 * Authorization error
 */
export function authorizationError(message: string = 'Permission denied'): GraphQLError {
  return createGraphQLError(message, 'FORBIDDEN', 403);
}

/**
 * Validation error
 */
export function validationError(message: string, details?: any): GraphQLError {
  return createGraphQLError(message, 'BAD_USER_INPUT', 400, details);
}

/**
 * Not found error
 */
export function notFoundError(resource: string): GraphQLError {
  return createGraphQLError(`${resource} not found`, 'NOT_FOUND', 404);
}

/**
 * Rate limit error
 */
export function rateLimitError(message: string = 'Rate limit exceeded'): GraphQLError {
  return createGraphQLError(message, 'RATE_LIMIT_EXCEEDED', 429);
}

/**
 * Internal server error
 */
export function internalError(message: string = 'Internal server error'): GraphQLError {
  return createGraphQLError(message, 'INTERNAL_SERVER_ERROR', 500);
}
