/**
 * @auth Directive
 * 
 * Requires authentication for a field or type.
 * Throws error if user is not authenticated.
 * 
 * Usage:
 * type Query {
 *   me: User @auth
 * }
 */

import { mapSchema, getDirective, MapperKind } from '@graphql-tools/utils';
import { GraphQLSchema, defaultFieldResolver, GraphQLFieldConfig } from 'graphql';
import { GraphQLContext, requireAuth } from '../context';

export function authDirective(schema: GraphQLSchema): GraphQLSchema {
  return mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig: GraphQLFieldConfig<any, any>) => {
      const authDirective = getDirective(schema, fieldConfig, 'auth')?.[0];

      if (authDirective) {
        const { resolve = defaultFieldResolver } = fieldConfig;

        fieldConfig.resolve = async function (source, args, context: GraphQLContext, info) {
          // Require authentication
          requireAuth(context);

          // Call original resolver
          return resolve(source, args, context, info);
        };
      }

      return fieldConfig;
    },
  });
}
