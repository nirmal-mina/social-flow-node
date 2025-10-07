/**
 * @subscription Directive
 * 
 * Requires specific subscription plan to access a field.
 * Throws error if user doesn't have required plan.
 * 
 * Usage:
 * type Mutation {
 *   createLivestream: Livestream @subscription(plan: PRO)
 * }
 */

import { mapSchema, getDirective, MapperKind } from '@graphql-tools/utils';
import { GraphQLSchema, defaultFieldResolver, GraphQLFieldConfig } from 'graphql';
import { GraphQLContext, requireAuth } from '../context';

const PLAN_HIERARCHY = ['FREE', 'PRO', 'ENTERPRISE', 'CUSTOM'];

export function subscriptionDirective(schema: GraphQLSchema): GraphQLSchema {
  return mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig: GraphQLFieldConfig<any, any>) => {
      const subscriptionDirective = getDirective(schema, fieldConfig, 'subscription')?.[0];

      if (subscriptionDirective) {
        const { resolve = defaultFieldResolver } = fieldConfig;
        const requiredPlan = subscriptionDirective.plan;

        fieldConfig.resolve = async function (source, args, context: GraphQLContext, info) {
          // Require authentication
          const user = requireAuth(context);

          // Get user's subscription
          const subscription = await context.repositories.subscription.findByUserId(user.id);

          if (!subscription) {
            throw new Error(`This feature requires ${requiredPlan} subscription`);
          }

          // Check if user has required plan
          const userPlanIndex = PLAN_HIERARCHY.indexOf(subscription.plan);
          const requiredPlanIndex = PLAN_HIERARCHY.indexOf(requiredPlan);

          if (userPlanIndex < requiredPlanIndex) {
            throw new Error(
              `This feature requires ${requiredPlan} subscription. Your current plan: ${subscription.plan}`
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
