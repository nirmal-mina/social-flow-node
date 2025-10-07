/**
 * DataLoader Configuration
 * 
 * DataLoader provides batching and caching for efficient data fetching.
 * Solves the N+1 query problem common in GraphQL.
 * 
 * Example without DataLoader:
 * Query: { posts { author { name } } }
 * - 1 query for posts
 * - N queries for each author (N+1 problem!)
 * 
 * Example with DataLoader:
 * Query: { posts { author { name } } }
 * - 1 query for posts
 * - 1 batched query for all authors (optimal!)
 */

import DataLoader from 'dataloader';
import { User } from '../../domain/entities/user';
import { Post } from '../../domain/entities/post';
import { Comment } from '../../domain/entities/comment';
import { Notification } from '../../domain/entities/notification';
import { Subscription } from '../../domain/entities/subscription';
import { GraphQLContext } from './context';
import { logger } from '../../observability/logger';
import { metrics } from '../../observability/metrics';

export interface DataLoaders {
  userLoader: DataLoader<string, User | null>;
  postLoader: DataLoader<string, Post | null>;
  commentLoader: DataLoader<string, Comment | null>;
  notificationLoader: DataLoader<string, Notification | null>;
  subscriptionLoader: DataLoader<string, Subscription | null>;
  
  // Relationship loaders
  postsByAuthorLoader: DataLoader<string, Post[]>;
  commentsByPostLoader: DataLoader<string, Comment[]>;
  followerCountLoader: DataLoader<string, number>;
  followingCountLoader: DataLoader<string, number>;
  isFollowingLoader: DataLoader<string, boolean>;
  postLikeCountLoader: DataLoader<string, number>;
  isPostLikedLoader: DataLoader<string, boolean>;
}

/**
 * Create DataLoaders for a request
 */
export function createDataLoaders(context: GraphQLContext): DataLoaders {
  return {
    // Primary entity loaders
    userLoader: createUserLoader(context),
    postLoader: createPostLoader(context),
    commentLoader: createCommentLoader(context),
    notificationLoader: createNotificationLoader(context),
    subscriptionLoader: createSubscriptionLoader(context),

    // Relationship loaders
    postsByAuthorLoader: createPostsByAuthorLoader(context),
    commentsByPostLoader: createCommentsByPostLoader(context),
    followerCountLoader: createFollowerCountLoader(context),
    followingCountLoader: createFollowingCountLoader(context),
    isFollowingLoader: createIsFollowingLoader(context),
    postLikeCountLoader: createPostLikeCountLoader(context),
    isPostLikedLoader: createIsPostLikedLoader(context),
  };
}

/**
 * User Loader
 * Batches user queries by ID
 */
function createUserLoader(context: GraphQLContext): DataLoader<string, User | null> {
  return new DataLoader(
    async (userIds: readonly string[]) => {
      const startTime = Date.now();

      try {
        logger.debug('Batching user queries', { count: userIds.length });

        // Fetch all users in one query
        const users = await context.repositories.user.findByIds(Array.from(userIds));

        // Create a map for quick lookup
        const userMap = new Map(users.map(user => [user.id, user]));

        // Return users in the same order as requested IDs
        const result = userIds.map(id => userMap.get(id) || null);

        const duration = Date.now() - startTime;
        metrics.histogram('dataloader.user.batch', duration, {
          count: userIds.length.toString(),
        });

        return result;
      } catch (error) {
        logger.error('User DataLoader error', { error, userIds });
        // Return array of nulls on error
        return userIds.map(() => null);
      }
    },
    {
      cacheKeyFn: (key) => key,
      maxBatchSize: 100,
    }
  );
}

/**
 * Post Loader
 * Batches post queries by ID
 */
function createPostLoader(context: GraphQLContext): DataLoader<string, Post | null> {
  return new DataLoader(
    async (postIds: readonly string[]) => {
      const startTime = Date.now();

      try {
        logger.debug('Batching post queries', { count: postIds.length });

        const posts = await context.repositories.post.findByIds(Array.from(postIds));
        const postMap = new Map(posts.map(post => [post.id, post]));
        const result = postIds.map(id => postMap.get(id) || null);

        const duration = Date.now() - startTime;
        metrics.histogram('dataloader.post.batch', duration, {
          count: postIds.length.toString(),
        });

        return result;
      } catch (error) {
        logger.error('Post DataLoader error', { error, postIds });
        return postIds.map(() => null);
      }
    },
    {
      maxBatchSize: 100,
    }
  );
}

/**
 * Comment Loader
 * Batches comment queries by ID
 */
function createCommentLoader(context: GraphQLContext): DataLoader<string, Comment | null> {
  return new DataLoader(
    async (commentIds: readonly string[]) => {
      const startTime = Date.now();

      try {
        const comments = await context.repositories.comment.findByIds(Array.from(commentIds));
        const commentMap = new Map(comments.map(comment => [comment.id, comment]));
        const result = commentIds.map(id => commentMap.get(id) || null);

        const duration = Date.now() - startTime;
        metrics.histogram('dataloader.comment.batch', duration);

        return result;
      } catch (error) {
        logger.error('Comment DataLoader error', { error });
        return commentIds.map(() => null);
      }
    }
  );
}

/**
 * Notification Loader
 */
function createNotificationLoader(
  context: GraphQLContext
): DataLoader<string, Notification | null> {
  return new DataLoader(async (notificationIds: readonly string[]) => {
    const notifications = await context.repositories.notification.findByIds(
      Array.from(notificationIds)
    );
    const notificationMap = new Map(
      notifications.map(notification => [notification.id, notification])
    );
    return notificationIds.map(id => notificationMap.get(id) || null);
  });
}

/**
 * Subscription Loader
 */
function createSubscriptionLoader(
  context: GraphQLContext
): DataLoader<string, Subscription | null> {
  return new DataLoader(async (userIds: readonly string[]) => {
    const subscriptions = await context.repositories.subscription.findByUserIds(
      Array.from(userIds)
    );
    const subscriptionMap = new Map(
      subscriptions.map(sub => [sub.userId, sub])
    );
    return userIds.map(id => subscriptionMap.get(id) || null);
  });
}

/**
 * Posts by Author Loader
 * Batches "get posts for these authors" queries
 */
function createPostsByAuthorLoader(context: GraphQLContext): DataLoader<string, Post[]> {
  return new DataLoader(async (authorIds: readonly string[]) => {
    const posts = await context.repositories.post.findByAuthorIds(
      Array.from(authorIds)
    );

    // Group posts by author
    const postsByAuthor = new Map<string, Post[]>();
    for (const post of posts) {
      const authorPosts = postsByAuthor.get(post.authorId) || [];
      authorPosts.push(post);
      postsByAuthor.set(post.authorId, authorPosts);
    }

    return authorIds.map(id => postsByAuthor.get(id) || []);
  });
}

/**
 * Comments by Post Loader
 * Batches "get comments for these posts" queries
 */
function createCommentsByPostLoader(context: GraphQLContext): DataLoader<string, Comment[]> {
  return new DataLoader(async (postIds: readonly string[]) => {
    const comments = await context.repositories.comment.findByPostIds(
      Array.from(postIds)
    );

    // Group comments by post
    const commentsByPost = new Map<string, Comment[]>();
    for (const comment of comments) {
      const postComments = commentsByPost.get(comment.postId) || [];
      postComments.push(comment);
      commentsByPost.set(comment.postId, postComments);
    }

    return postIds.map(id => commentsByPost.get(id) || []);
  });
}

/**
 * Follower Count Loader
 * Batches follower count queries
 */
function createFollowerCountLoader(context: GraphQLContext): DataLoader<string, number> {
  return new DataLoader(async (userIds: readonly string[]) => {
    const counts = await context.services.follow.getFollowerCounts(Array.from(userIds));
    const countMap = new Map(counts.map((count, index) => [userIds[index], count]));
    return userIds.map(id => countMap.get(id) || 0);
  });
}

/**
 * Following Count Loader
 */
function createFollowingCountLoader(context: GraphQLContext): DataLoader<string, number> {
  return new DataLoader(async (userIds: readonly string[]) => {
    const counts = await context.services.follow.getFollowingCounts(Array.from(userIds));
    const countMap = new Map(counts.map((count, index) => [userIds[index], count]));
    return userIds.map(id => countMap.get(id) || 0);
  });
}

/**
 * Is Following Loader
 * Batches "does current user follow these users?" queries
 */
function createIsFollowingLoader(context: GraphQLContext): DataLoader<string, boolean> {
  return new DataLoader(async (targetUserIds: readonly string[]) => {
    if (!context.user) {
      return targetUserIds.map(() => false);
    }

    const followStatuses = await context.services.follow.checkFollowingBatch(
      context.user.id,
      Array.from(targetUserIds)
    );

    return targetUserIds.map((_, index) => followStatuses[index] || false);
  });
}

/**
 * Post Like Count Loader
 */
function createPostLikeCountLoader(context: GraphQLContext): DataLoader<string, number> {
  return new DataLoader(async (postIds: readonly string[]) => {
    const counts = await context.services.post.getLikeCounts(Array.from(postIds));
    const countMap = new Map(counts.map((count, index) => [postIds[index], count]));
    return postIds.map(id => countMap.get(id) || 0);
  });
}

/**
 * Is Post Liked Loader
 * Batches "has current user liked these posts?" queries
 */
function createIsPostLikedLoader(context: GraphQLContext): DataLoader<string, boolean> {
  return new DataLoader(async (postIds: readonly string[]) => {
    if (!context.user) {
      return postIds.map(() => false);
    }

    const likeStatuses = await context.services.post.checkLikedBatch(
      context.user.id,
      Array.from(postIds)
    );

    return postIds.map((_, index) => likeStatuses[index] || false);
  });
}
