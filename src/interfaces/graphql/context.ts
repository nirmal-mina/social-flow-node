/**
 * GraphQL Context
 * 
 * Provides request-scoped context for all resolvers:
 * - Authenticated user
 * - DataLoaders for batching
 * - Services and repositories
 * - Request metadata
 */

import { Request } from 'express';
import { User } from '../../domain/entities/user';
import { AuthService } from '../../application/services/auth-service';
import { UserRepository } from '../../domain/repositories/user-repository';
import { PostRepository } from '../../domain/repositories/post-repository';
import { CommentRepository } from '../../domain/repositories/comment-repository';
import { NotificationRepository } from '../../domain/repositories/notification-repository';
import { SubscriptionRepository } from '../../domain/repositories/subscription-repository';
import { LivestreamRepository } from '../../domain/repositories/livestream-repository';
import { PostService } from '../../domain/services/post-service';
import { UserService } from '../../domain/services/user-service';
import { CommentService } from '../../domain/services/comment-service';
import { NotificationService } from '../../domain/services/notification-service';
import { FollowService } from '../../domain/services/follow-service';
import { LivestreamService } from '../../domain/services/livestream-service';
import { SearchService } from '../../application/services/search-service';
import { FeedService } from '../../application/services/feed-service';
import { AnalyticsService } from '../../application/services/analytics-service';
import { DataLoaders } from './dataloaders';
import { logger } from '../../observability/logger';

export interface GraphQLContext {
  // Authentication
  user?: User;
  token?: string;
  isAuthenticated: boolean;

  // Request metadata
  req?: Request;
  ip?: string;
  userAgent?: string;

  // Services
  services: {
    auth: AuthService;
    user: UserService;
    post: PostService;
    comment: CommentService;
    notification: NotificationService;
    follow: FollowService;
    livestream: LivestreamService;
    search: SearchService;
    feed: FeedService;
    analytics: AnalyticsService;
  };

  // Repositories
  repositories: {
    user: UserRepository;
    post: PostRepository;
    comment: CommentRepository;
    notification: NotificationRepository;
    subscription: SubscriptionRepository;
    livestream: LivestreamRepository;
  };

  // DataLoaders (for N+1 query prevention)
  loaders?: DataLoaders;
}

/**
 * Create GraphQL context for each request
 */
export async function createContext(params: {
  token?: string;
  req?: Request;
}): Promise<GraphQLContext> {
  const { token, req } = params;

  // Initialize services and repositories
  // In production, these would be injected via DI container
  const authService = new AuthService(/* dependencies */);
  const userRepository = getUserRepository();
  const postRepository = getPostRepository();
  const commentRepository = getCommentRepository();
  const notificationRepository = getNotificationRepository();
  const subscriptionRepository = getSubscriptionRepository();
  const livestreamRepository = getLivestreamRepository();

  const userService = new UserService(/* dependencies */);
  const postService = new PostService(/* dependencies */);
  const commentService = new CommentService(/* dependencies */);
  const notificationService = new NotificationService(/* dependencies */);
  const followService = new FollowService(/* dependencies */);
  const livestreamService = new LivestreamService(/* dependencies */);
  const searchService = new SearchService(/* dependencies */);
  const feedService = new FeedService(/* dependencies */);
  const analyticsService = new AnalyticsService(/* dependencies */);

  // Authenticate user if token provided
  let user: User | undefined;
  let isAuthenticated = false;

  if (token) {
    try {
      const decoded = await authService.verifyToken(token);
      user = await userRepository.findById(decoded.userId);
      isAuthenticated = !!user;

      if (user) {
        logger.debug('GraphQL request authenticated', {
          userId: user.id,
          username: user.username,
        });
      }
    } catch (error) {
      logger.warn('GraphQL authentication failed', { error });
      // Don't throw - allow unauthenticated queries
    }
  }

  return {
    user,
    token,
    isAuthenticated,
    req,
    ip: req?.ip,
    userAgent: req?.headers['user-agent'],
    services: {
      auth: authService,
      user: userService,
      post: postService,
      comment: commentService,
      notification: notificationService,
      follow: followService,
      livestream: livestreamService,
      search: searchService,
      feed: feedService,
      analytics: analyticsService,
    },
    repositories: {
      user: userRepository,
      post: postRepository,
      comment: commentRepository,
      notification: notificationRepository,
      subscription: subscriptionRepository,
      livestream: livestreamRepository,
    },
  };
}

/**
 * Helper functions to get repository instances
 * In production, use DI container
 */
function getUserRepository(): UserRepository {
  // Return singleton instance
  return global.__userRepository as UserRepository;
}

function getPostRepository(): PostRepository {
  return global.__postRepository as PostRepository;
}

function getCommentRepository(): CommentRepository {
  return global.__commentRepository as CommentRepository;
}

function getNotificationRepository(): NotificationRepository {
  return global.__notificationRepository as NotificationRepository;
}

function getSubscriptionRepository(): SubscriptionRepository {
  return global.__subscriptionRepository as SubscriptionRepository;
}

function getLivestreamRepository(): LivestreamRepository {
  return global.__livestreamRepository as LivestreamRepository;
}

/**
 * Ensure user is authenticated
 * Throws error if not
 */
export function requireAuth(context: GraphQLContext): User {
  if (!context.isAuthenticated || !context.user) {
    throw new Error('Authentication required');
  }
  return context.user;
}

/**
 * Ensure user has specific subscription plan
 */
export function requireSubscription(
  context: GraphQLContext,
  minimumPlan: string
): void {
  const user = requireAuth(context);

  // Check subscription
  // In production, fetch from repository
  const subscription = null; // await context.repositories.subscription.findByUserId(user.id);

  if (!subscription || !hasMinimumPlan(subscription.plan, minimumPlan)) {
    throw new Error(`This feature requires ${minimumPlan} subscription or higher`);
  }
}

/**
 * Check if plan meets minimum requirement
 */
function hasMinimumPlan(userPlan: string, minimumPlan: string): boolean {
  const planHierarchy = ['FREE', 'PRO', 'ENTERPRISE', 'CUSTOM'];
  const userPlanIndex = planHierarchy.indexOf(userPlan);
  const minimumPlanIndex = planHierarchy.indexOf(minimumPlan);

  return userPlanIndex >= minimumPlanIndex;
}
