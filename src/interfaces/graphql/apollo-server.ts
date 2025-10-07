/**
 * Apollo Server Setup
 * 
 * Configures Apollo Server with:
 * - GraphQL schema
 * - Custom resolvers
 * - Authentication context
 * - DataLoader for N+1 prevention
 * - WebSocket subscriptions
 * - Error handling
 * - Query complexity limits
 * - Performance monitoring
 */

import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/lib/use/ws';
import { readFileSync } from 'fs';
import { join } from 'path';
import express from 'express';
import http from 'http';
import cors from 'cors';
import { json } from 'body-parser';

import { resolvers } from './resolvers';
import { createContext, GraphQLContext } from './context';
import { formatError } from './errors';
import { createDataLoaders } from './dataloaders';
import { authDirective } from './directives/auth-directive';
import { subscriptionDirective } from './directives/subscription-directive';
import { rateLimitDirective } from './directives/rate-limit-directive';
import { logger } from '../../observability/logger';
import { metrics } from '../../observability/metrics';

// Load GraphQL schema
const typeDefs = readFileSync(
  join(__dirname, 'schema.graphql'),
  'utf-8'
);

/**
 * Create and configure Apollo Server
 */
export async function createApolloServer() {
  // Create Express app
  const app = express();
  const httpServer = http.createServer(app);

  // Create WebSocket server for subscriptions
  const wsServer = new WebSocketServer({
    server: httpServer,
    path: '/graphql',
  });

  // Apply custom directives
  let schema = makeExecutableSchema({
    typeDefs,
    resolvers,
  });

  schema = authDirective(schema);
  schema = subscriptionDirective(schema);
  schema = rateLimitDirective(schema);

  // Configure WebSocket subscription handler
  const serverCleanup = useServer(
    {
      schema,
      context: async (ctx) => {
        // Extract token from connection params
        const token = ctx.connectionParams?.authorization as string;
        return createContext({ token });
      },
      onConnect: async (ctx) => {
        logger.info('WebSocket client connected', {
          connectionParams: ctx.connectionParams,
        });
      },
      onDisconnect: async (ctx) => {
        logger.info('WebSocket client disconnected');
      },
    },
    wsServer
  );

  // Create Apollo Server
  const server = new ApolloServer<GraphQLContext>({
    schema,
    plugins: [
      // Proper shutdown for HTTP server
      ApolloServerPluginDrainHttpServer({ httpServer }),
      
      // Proper shutdown for WebSocket server
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await serverCleanup.dispose();
            },
          };
        },
      },

      // Landing page in development
      process.env.NODE_ENV === 'development'
        ? ApolloServerPluginLandingPageLocalDefault({ embed: true })
        : ApolloServerPluginLandingPageLocalDefault({ embed: false }),

      // Custom logging plugin
      {
        async requestDidStart(requestContext) {
          const startTime = Date.now();
          const operationName = requestContext.request.operationName || 'Anonymous';

          return {
            async willSendResponse(requestContext) {
              const duration = Date.now() - startTime;

              metrics.histogram('graphql.request.duration', duration, {
                operation: operationName,
                success: !requestContext.errors,
              });

              logger.info('GraphQL request completed', {
                operation: operationName,
                duration,
                errors: requestContext.errors?.length || 0,
              });
            },
            async didEncounterErrors(requestContext) {
              logger.error('GraphQL errors', {
                operation: operationName,
                errors: requestContext.errors,
              });

              metrics.increment('graphql.errors', {
                operation: operationName,
              });
            },
          };
        },
      },

      // Query complexity limit
      {
        async requestDidStart() {
          return {
            async didResolveOperation(requestContext) {
              const complexity = calculateQueryComplexity(
                requestContext.document,
                requestContext.operationName || undefined
              );

              const maxComplexity = 1000;
              
              if (complexity > maxComplexity) {
                throw new Error(
                  `Query is too complex: ${complexity}. Maximum allowed complexity: ${maxComplexity}`
                );
              }

              metrics.histogram('graphql.query.complexity', complexity);
            },
          };
        },
      },
    ],
    formatError,
    introspection: process.env.NODE_ENV === 'development',
  });

  await server.start();

  // Apply CORS
  app.use(
    '/graphql',
    cors<cors.CorsRequest>({
      origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
      credentials: true,
    }),
    json({ limit: '10mb' }),
    expressMiddleware(server, {
      context: async ({ req }) => {
        // Extract auth token from header
        const token = req.headers.authorization?.replace('Bearer ', '');

        // Create context with DataLoaders
        const baseContext = await createContext({ token, req });
        const dataLoaders = createDataLoaders(baseContext);

        return {
          ...baseContext,
          loaders: dataLoaders,
        };
      },
    })
  );

  return { app, httpServer, server };
}

/**
 * Start the GraphQL server
 */
export async function startGraphQLServer(port: number = 4000) {
  const { app, httpServer, server } = await createApolloServer();

  await new Promise<void>((resolve) => {
    httpServer.listen(port, resolve);
  });

  logger.info(`🚀 GraphQL server ready at http://localhost:${port}/graphql`);
  logger.info(`🔌 WebSocket subscriptions ready at ws://localhost:${port}/graphql`);

  return { app, httpServer, server };
}

/**
 * Calculate query complexity
 * Simple implementation - can be enhanced with graphql-query-complexity
 */
function calculateQueryComplexity(
  document: any,
  operationName?: string
): number {
  // Simplified complexity calculation
  // In production, use graphql-query-complexity library
  let complexity = 0;

  function visit(node: any, depth: number = 0) {
    if (!node) return;

    if (node.kind === 'Field') {
      // Base cost per field
      complexity += 1;

      // Additional cost for nested fields
      complexity += depth;

      // Additional cost for connections (pagination)
      if (node.name?.value?.endsWith('Connection')) {
        complexity += 10;
      }

      // Visit selection set
      if (node.selectionSet) {
        node.selectionSet.selections.forEach((selection: any) => {
          visit(selection, depth + 1);
        });
      }
    } else if (node.selectionSet) {
      node.selectionSet.selections.forEach((selection: any) => {
        visit(selection, depth);
      });
    }

    if (node.definitions) {
      node.definitions.forEach((definition: any) => {
        visit(definition, 0);
      });
    }
  }

  visit(document);

  return complexity;
}

/**
 * Graceful shutdown
 */
export async function shutdownGraphQLServer(server: ApolloServer, httpServer: http.Server) {
  logger.info('Shutting down GraphQL server...');

  await server.stop();
  
  await new Promise<void>((resolve, reject) => {
    httpServer.close((err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });

  logger.info('GraphQL server shut down successfully');
}
