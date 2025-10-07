/**
 * @rateLimit Directive
 * 
 * Applies rate limiting to a field based on user or IP.
 * Throws error if rate limit exceeded.
 * 
 * Usage:
 * type Mutation {
 *   createPost: Post @rateLimit(max: 100, window: 3600)
 * }
 */

import { mapSchema, getDirective, MapperKind } from '@graphql-tools/utils';
import { GraphQLSchema, defaultFieldResolver, GraphQLFieldConfig } from 'graphql';
import { GraphQLContext } from '../context';
import { RateLimiterService } from '../../../application/services/rate-limiter-service';

const rateLimiter = new RateLimiterService(/* dependencies */);

export function rateLimitDirective(schema: GraphQLSchema): GraphQLSchema {
  return mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig: GraphQLFieldConfig<any, any>) => {
      const rateLimitDirective = getDirective(schema, fieldConfig, 'rateLimit')?.[0];

      if (rateLimitDirective) {
        const { resolve = defaultFieldResolver } = fieldConfig;
        const max = rateLimitDirective.max;
        const window = rateLimitDirective.window;

        fieldConfig.resolve = async function (source, args, context: GraphQLContext, info) {
          // Use user ID if authenticated, otherwise IP address
          const key = context.user?.id || context.ip || 'anonymous';
          const rateLimitKey = `graphql:${info.fieldName}:${key}`;

          // Check rate limit
          const allowed = await rateLimiter.checkLimit(rateLimitKey, max, window);

          if (!allowed) {
            throw new Error(
              `Rate limit exceeded for ${info.fieldName}. Try again in ${Math.ceil(window / 60)} minutes.`
            );
          }

          // Call original resolver
          return resolve(source, args, context, info);
        };
      }

      return fieldConfig;
    },
  });
}
