/**
 * GraphQL Resolvers
 * 
 * Implements all queries, mutations, and subscriptions defined in the schema.
 * Delegates business logic to use cases and services.
 * 
 * Resolver naming convention:
 * - Query resolvers: name matches schema field
 * - Mutation resolvers: name matches schema field
 * - Field resolvers: resolve complex nested fields
 * - Subscription resolvers: return AsyncIterator for real-time updates
 */

import { PubSub } from 'graphql-subscriptions';
import { GraphQLContext, requireAuth } from './context';
import { logger } from '../../observability/logger';
import { metrics } from '../../observability/metrics';

// PubSub for subscriptions
const pubsub = new PubSub();

// Subscription topics
export const TOPICS = {
  NOTIFICATION_RECEIVED: 'NOTIFICATION_RECEIVED',
  POST_CREATED: 'POST_CREATED',
  POST_LIKED: 'POST_LIKED',
  POST_COMMENTED: 'POST_COMMENTED',
  LIVESTREAM_STARTED: 'LIVESTREAM_STARTED',
  LIVESTREAM_ENDED: 'LIVESTREAM_ENDED',
  LIVESTREAM_VIEWER_COUNT_CHANGED: 'LIVESTREAM_VIEWER_COUNT_CHANGED',
  CHAT_MESSAGE_RECEIVED: 'CHAT_MESSAGE_RECEIVED',
};

export const resolvers = {
  // ============================================================================
  // QUERIES
  // ============================================================================
  Query: {
    /**
     * Get current authenticated user
     */
    me: async (_: any, __: any, context: GraphQLContext) => {
      return requireAuth(context);
    },

    /**
     * Get user by ID or username
     */
    user: async (
      _: any,
      args: { id?: string; username?: string },
      context: GraphQLContext
    ) => {
      if (args.id) {
        return context.loaders?.userLoader.load(args.id);
      } else if (args.username) {
        return context.repositories.user.findByUsername(args.username);
      }
      throw new Error('Either id or username must be provided');
    },

    /**
     * Search users
     */
    users: async (
      _: any,
      args: { query?: string; first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const limit = Math.min(args.first || 20, 100);
      
      if (args.query) {
        const results = await context.services.search.searchUsers({
          query: args.query,
          limit,
          cursor: args.after,
        });

        return {
          edges: results.items.map(user => ({
            node: user,
            cursor: user.id,
          })),
          pageInfo: {
            hasNextPage: results.hasMore,
            hasPreviousPage: false,
            startCursor: results.items[0]?.id,
            endCursor: results.items[results.items.length - 1]?.id,
          },
          totalCount: results.total,
        };
      }

      // Return all users (paginated)
      const users = await context.repositories.user.findAll({
        limit,
        cursor: args.after,
      });

      return {
        edges: users.map(user => ({ node: user, cursor: user.id })),
        pageInfo: {
          hasNextPage: users.length === limit,
          hasPreviousPage: false,
          startCursor: users[0]?.id,
          endCursor: users[users.length - 1]?.id,
        },
        totalCount: await context.repositories.user.count(),
      };
    },

    /**
     * Get post by ID
     */
    post: async (_: any, args: { id: string }, context: GraphQLContext) => {
      return context.loaders?.postLoader.load(args.id);
    },

    /**
     * Get posts (optionally filtered by author)
     */
    posts: async (
      _: any,
      args: { authorId?: string; first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const limit = Math.min(args.first || 20, 100);

      let posts;
      if (args.authorId) {
        posts = await context.repositories.post.findByAuthorId(args.authorId, {
          limit,
          cursor: args.after,
        });
      } else {
        posts = await context.repositories.post.findAll({
          limit,
          cursor: args.after,
        });
      }

      return {
        edges: posts.map(post => ({ node: post, cursor: post.id })),
        pageInfo: {
          hasNextPage: posts.length === limit,
          hasPreviousPage: false,
          startCursor: posts[0]?.id,
          endCursor: posts[posts.length - 1]?.id,
        },
        totalCount: args.authorId
          ? await context.repositories.post.countByAuthor(args.authorId)
          : await context.repositories.post.count(),
      };
    },

    /**
     * Get personalized feed
     */
    feed: async (
      _: any,
      args: { type: string; first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      const limit = Math.min(args.first || 20, 100);

      const feed = await context.services.feed.getUserFeed({
        userId: user.id,
        feedType: args.type,
        limit,
        cursor: args.after,
      });

      return {
        type: args.type,
        posts: {
          edges: feed.posts.map(post => ({ node: post, cursor: post.id })),
          pageInfo: {
            hasNextPage: feed.hasMore,
            hasPreviousPage: false,
            endCursor: feed.posts[feed.posts.length - 1]?.id,
          },
          totalCount: feed.total,
        },
        refreshedAt: feed.refreshedAt,
      };
    },

    /**
     * Search across all content types
     */
    search: async (
      _: any,
      args: { query: string; type?: string; first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const limit = Math.min(args.first || 20, 100);

      const results = await context.services.search.search({
        query: args.query,
        type: args.type || 'ALL',
        limit,
        cursor: args.after,
      });

      return {
        edges: results.items.map(item => ({
          node: item,
          cursor: item.id,
          score: item.score || 0,
        })),
        pageInfo: {
          hasNextPage: results.hasMore,
          hasPreviousPage: false,
          endCursor: results.items[results.items.length - 1]?.id,
        },
        totalCount: results.total,
      };
    },

    /**
     * Get trending hashtags
     */
    trendingHashtags: async (
      _: any,
      args: { limit?: number },
      context: GraphQLContext
    ) => {
      const limit = Math.min(args.limit || 10, 50);
      return context.services.search.getTrendingHashtags(limit);
    },

    /**
     * Get trending posts
     */
    trendingPosts: async (
      _: any,
      args: { first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const limit = Math.min(args.first || 20, 100);
      const posts = await context.services.feed.getTrendingPosts({
        limit,
        cursor: args.after,
      });

      return {
        edges: posts.map(post => ({ node: post, cursor: post.id })),
        pageInfo: {
          hasNextPage: posts.length === limit,
          hasPreviousPage: false,
          endCursor: posts[posts.length - 1]?.id,
        },
        totalCount: 0, // Trending doesn't have stable total
      };
    },

    /**
     * Get livestream by ID
     */
    livestream: async (
      _: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.repositories.livestream.findById(args.id);
    },

    /**
     * Get livestreams (optionally filtered by status)
     */
    livestreams: async (
      _: any,
      args: { status?: string; first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const limit = Math.min(args.first || 20, 100);
      const livestreams = await context.repositories.livestream.findByStatus(
        args.status || 'LIVE',
        { limit, cursor: args.after }
      );

      return {
        edges: livestreams.map(stream => ({ node: stream, cursor: stream.id })),
        pageInfo: {
          hasNextPage: livestreams.length === limit,
          hasPreviousPage: false,
          endCursor: livestreams[livestreams.length - 1]?.id,
        },
        totalCount: 0,
      };
    },

    /**
     * Get user notifications
     */
    notifications: async (
      _: any,
      args: { unreadOnly?: boolean; first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      const limit = Math.min(args.first || 20, 100);

      const notifications = await context.repositories.notification.findByUserId(
        user.id,
        {
          unreadOnly: args.unreadOnly || false,
          limit,
          cursor: args.after,
        }
      );

      const unreadCount = await context.repositories.notification.countUnread(
        user.id
      );

      return {
        edges: notifications.map(notif => ({ node: notif, cursor: notif.id })),
        pageInfo: {
          hasNextPage: notifications.length === limit,
          hasPreviousPage: false,
          endCursor: notifications[notifications.length - 1]?.id,
        },
        totalCount: notifications.length,
        unreadCount,
      };
    },

    /**
     * Get user's subscription
     */
    subscription: async (_: any, __: any, context: GraphQLContext) => {
      const user = requireAuth(context);
      return context.loaders?.subscriptionLoader.load(user.id);
    },

    /**
     * Get available subscription plans
     */
    subscriptionPlans: async () => {
      return [
        {
          plan: 'FREE',
          name: 'Free',
          price: 0,
          currency: 'USD',
          billingPeriod: 'month',
          limits: {
            postsPerMonth: 10,
            videoUploadsPerMonth: 0,
            storageGB: 0.1,
            streamingHoursPerMonth: 0,
            maxFollowers: 1000,
            apiCallsPerDay: 100,
            teamMembers: 1,
            prioritySupport: false,
          },
          features: ['Basic posting', 'Follow users', 'Comment on posts'],
        },
        {
          plan: 'PRO',
          name: 'Pro',
          price: 2900,
          currency: 'USD',
          billingPeriod: 'month',
          limits: {
            postsPerMonth: 1000,
            videoUploadsPerMonth: 10,
            storageGB: 100,
            streamingHoursPerMonth: 100,
            maxFollowers: -1,
            apiCallsPerDay: 1000,
            teamMembers: 3,
            prioritySupport: false,
          },
          features: [
            'Unlimited posts',
            'Video uploads',
            'Livestreaming',
            'Verified badge',
            'Analytics',
          ],
        },
        {
          plan: 'ENTERPRISE',
          name: 'Enterprise',
          price: 29900,
          currency: 'USD',
          billingPeriod: 'month',
          limits: {
            postsPerMonth: -1,
            videoUploadsPerMonth: -1,
            storageGB: 1000,
            streamingHoursPerMonth: -1,
            maxFollowers: -1,
            apiCallsPerDay: 10000,
            teamMembers: 10,
            prioritySupport: true,
          },
          features: [
            'Everything in Pro',
            'Unlimited everything',
            'Priority support',
            'Custom branding',
            'Dedicated account manager',
          ],
        },
      ];
    },
  },

  // ============================================================================
  // MUTATIONS
  // ============================================================================
  Mutation: {
    /**
     * User authentication
     */
    login: async (
      _: any,
      args: { email: string; password: string },
      context: GraphQLContext
    ) => {
      const result = await context.services.auth.login(args.email, args.password);
      
      // Track analytics
      await context.services.analytics.trackEvent('user.login', {
        userId: result.user.id,
        dimensions: {
          platform: 'web' as any,
        },
      });

      return result;
    },

    signup: async (
      _: any,
      args: { input: any },
      context: GraphQLContext
    ) => {
      const result = await context.services.auth.signup(args.input);
      
      // Track analytics
      await context.services.analytics.trackEvent('user.signup', {
        userId: result.user.id,
        properties: {
          username: result.user.username,
        },
        dimensions: {
          platform: 'web' as any,
        },
      });

      return result;
    },

    logout: async (_: any, __: any, context: GraphQLContext) => {
      const user = requireAuth(context);
      await context.services.auth.logout(user.id);
      return true;
    },

    /**
     * Create post
     */
    createPost: async (
      _: any,
      args: { input: any },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      
      const post = await context.services.post.createPost({
        authorId: user.id,
        content: args.input.content,
        mediaIds: args.input.mediaIds || [],
        visibility: args.input.visibility || 'PUBLIC',
      });

      // Track analytics
      await context.services.analytics.trackEvent('post.created', {
        userId: user.id,
        properties: {
          post_id: post.id,
          content_length: args.input.content.length,
          has_media: (args.input.mediaIds?.length || 0) > 0,
        },
      });

      // Publish to subscribers
      pubsub.publish(TOPICS.POST_CREATED, {
        postCreated: post,
        authorId: user.id,
      });

      return post;
    },

    /**
     * Like post
     */
    likePost: async (
      _: any,
      args: { postId: string },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      
      await context.services.post.likePost(user.id, args.postId);
      const post = await context.loaders?.postLoader.load(args.postId);

      // Track analytics
      await context.services.analytics.trackEvent('post.liked', {
        userId: user.id,
        properties: { post_id: args.postId },
      });

      // Publish to subscribers
      pubsub.publish(TOPICS.POST_LIKED, { postLiked: post, postId: args.postId });

      return post;
    },

    /**
     * Create comment
     */
    createComment: async (
      _: any,
      args: { input: any },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      
      const comment = await context.services.comment.createComment({
        authorId: user.id,
        postId: args.input.postId,
        content: args.input.content,
        parentCommentId: args.input.parentCommentId,
      });

      // Track analytics
      await context.services.analytics.trackEvent('comment.created', {
        userId: user.id,
        properties: {
          comment_id: comment.id,
          post_id: args.input.postId,
        },
      });

      // Publish to subscribers
      pubsub.publish(TOPICS.POST_COMMENTED, {
        postCommented: comment,
        postId: args.input.postId,
      });

      return comment;
    },

    /**
     * Follow user
     */
    followUser: async (
      _: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      
      await context.services.follow.followUser(user.id, args.userId);
      const targetUser = await context.loaders?.userLoader.load(args.userId);

      // Track analytics
      await context.services.analytics.trackEvent('user.followed', {
        userId: user.id,
        properties: { followed_user_id: args.userId },
      });

      return targetUser;
    },

    /**
     * Create livestream
     */
    createLivestream: async (
      _: any,
      args: { input: any },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      
      const livestream = await context.services.livestream.createStream({
        streamerId: user.id,
        title: args.input.title,
        description: args.input.description,
        category: args.input.category,
        tags: args.input.tags || [],
        chatEnabled: args.input.chatEnabled ?? true,
        scheduledFor: args.input.scheduledFor,
      });

      return livestream;
    },

    /**
     * Start livestream
     */
    startLivestream: async (
      _: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);
      
      const livestream = await context.services.livestream.startStream(args.id, user.id);

      // Track analytics
      await context.services.analytics.trackEvent('livestream.started', {
        userId: user.id,
        properties: { stream_id: args.id },
      });

      // Publish to subscribers
      pubsub.publish(TOPICS.LIVESTREAM_STARTED, {
        livestreamStarted: livestream,
        streamerId: user.id,
      });

      return livestream;
    },
  },

  // ============================================================================
  // FIELD RESOLVERS
  // ============================================================================
  User: {
    // Use DataLoader to batch user lookups
    followerCount: async (user: any, _: any, context: GraphQLContext) => {
      return context.loaders?.followerCountLoader.load(user.id) || 0;
    },

    followingCount: async (user: any, _: any, context: GraphQLContext) => {
      return context.loaders?.followingCountLoader.load(user.id) || 0;
    },

    isFollowing: async (user: any, _: any, context: GraphQLContext) => {
      if (!context.user) return false;
      return context.loaders?.isFollowingLoader.load(user.id) || false;
    },

    posts: async (
      user: any,
      args: { first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const posts = await context.loaders?.postsByAuthorLoader.load(user.id) || [];
      
      return {
        edges: posts.map(post => ({ node: post, cursor: post.id })),
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: false,
        },
        totalCount: posts.length,
      };
    },

    subscription: async (user: any, _: any, context: GraphQLContext) => {
      return context.loaders?.subscriptionLoader.load(user.id);
    },
  },

  Post: {
    author: async (post: any, _: any, context: GraphQLContext) => {
      return context.loaders?.userLoader.load(post.authorId);
    },

    likeCount: async (post: any, _: any, context: GraphQLContext) => {
      return context.loaders?.postLikeCountLoader.load(post.id) || 0;
    },

    isLiked: async (post: any, _: any, context: GraphQLContext) => {
      if (!context.user) return false;
      return context.loaders?.isPostLikedLoader.load(post.id) || false;
    },

    comments: async (
      post: any,
      args: { first?: number; after?: string },
      context: GraphQLContext
    ) => {
      const comments = await context.loaders?.commentsByPostLoader.load(post.id) || [];
      
      return {
        edges: comments.map(comment => ({ node: comment, cursor: comment.id })),
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: false,
        },
        totalCount: comments.length,
      };
    },
  },

  Comment: {
    author: async (comment: any, _: any, context: GraphQLContext) => {
      return context.loaders?.userLoader.load(comment.authorId);
    },

    post: async (comment: any, _: any, context: GraphQLContext) => {
      return context.loaders?.postLoader.load(comment.postId);
    },
  },

  // ============================================================================
  // SUBSCRIPTIONS (Real-time updates)
  // ============================================================================
  Subscription: {
    notificationReceived: {
      subscribe: (_: any, __: any, context: GraphQLContext) => {
        requireAuth(context);
        return pubsub.asyncIterator([TOPICS.NOTIFICATION_RECEIVED]);
      },
    },

    postCreated: {
      subscribe: (_: any, args: { authorId?: string }) => {
        return pubsub.asyncIterator([TOPICS.POST_CREATED]);
      },
      filter: (payload: any, args: { authorId?: string }) => {
        if (!args.authorId) return true;
        return payload.authorId === args.authorId;
      },
    },

    livestreamStarted: {
      subscribe: () => {
        return pubsub.asyncIterator([TOPICS.LIVESTREAM_STARTED]);
      },
    },
  },
};

// Export pubsub for use in other parts of the application
export { pubsub };
