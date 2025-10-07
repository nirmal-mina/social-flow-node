/**
 * Get Personalized Feed Use Case
 * ML-powered recommendations based on user behavior
 */

import { logger } from '@observability/logger.js';
import type { PostRepository, CacheService } from '@domain/repositories/index.js';
import type { Post } from '@domain/entities/post.js';

export interface GetPersonalizedFeedRequest {
  userId: string;
  limit?: number;
  cursor?: string;
  excludeSeenPosts?: boolean;
}

export interface PersonalizedPost extends Post {
  relevanceScore: number;
  matchReasons: string[];
  similarUsers?: string[]; // Collaborative filtering
}

export interface GetPersonalizedFeedResponse {
  posts: PersonalizedPost[];
  nextCursor?: string;
  userProfile: UserInterestProfile;
}

export interface UserInterestProfile {
  userId: string;
  interests: InterestVector[];
  engagementHistory: EngagementPattern[];
  similarUsers: string[];
  lastUpdated: Date;
}

export interface InterestVector {
  topic: string;
  weight: number; // 0-1
  confidence: number; // 0-1
}

export interface EngagementPattern {
  contentType: 'text' | 'image' | 'video' | 'livestream';
  averageEngagementTime: number; // seconds
  preferredTimeOfDay: number; // 0-23
  weekdayPreference: number[]; // 0-6 (Sunday-Saturday)
}

/**
 * Get Personalized Feed Use Case
 * Uses collaborative filtering and content-based filtering
 */
export class GetPersonalizedFeedUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly cache: CacheService,
  ) {}

  async execute(request: GetPersonalizedFeedRequest): Promise<GetPersonalizedFeedResponse> {
    const {
      userId,
      limit = 20,
      cursor,
      excludeSeenPosts = true,
    } = request;

    logger.info({ userId, limit }, 'Generating personalized feed');

    try {
      // Get or build user interest profile
      const userProfile = await this.getUserProfile(userId);

      if (!userProfile.interests.length) {
        logger.warn({ userId }, 'User has no interest profile, returning empty feed');
        return {
          posts: [],
          userProfile,
        };
      }

      // Get posts based on user interests (content-based filtering)
      const contentBasedPosts = await this.getContentBasedRecommendations(
        userProfile,
        limit,
        cursor,
      );

      // Get posts liked by similar users (collaborative filtering)
      const collaborativePosts = await this.getCollaborativeRecommendations(
        userProfile,
        limit,
        cursor,
      );

      // Merge recommendations
      const allPosts = [...contentBasedPosts, ...collaborativePosts];

      // Filter out seen posts
      let filteredPosts = allPosts;
      if (excludeSeenPosts) {
        const seenPostIds = await this.getSeenPostIds(userId);
        filteredPosts = allPosts.filter(post => !seenPostIds.has(post.id));
      }

      // Remove duplicates and rank
      const uniquePosts = this.deduplicatePosts(filteredPosts);
      const rankedPosts = this.rankByRelevance(uniquePosts, userProfile);

      // Take top N
      const finalPosts = rankedPosts.slice(0, limit);

      // Generate cursor
      const nextCursor = finalPosts.length === limit
        ? this.generateCursor(finalPosts[finalPosts.length - 1])
        : undefined;

      // Mark posts as seen
      if (excludeSeenPosts) {
        await this.markPostsAsSeen(userId, finalPosts.map(p => p.id));
      }

      logger.info({
        userId,
        postCount: finalPosts.length,
        topInterests: userProfile.interests.slice(0, 5).map(i => i.topic),
      }, 'Personalized feed generated');

      return {
        posts: finalPosts,
        nextCursor,
        userProfile,
      };
    } catch (error) {
      logger.error({ error, userId }, 'Failed to generate personalized feed');
      throw error;
    }
  }

  /**
   * Get or build user interest profile
   */
  private async getUserProfile(userId: string): Promise<UserInterestProfile> {
    const cacheKey = `user:${userId}:profile`;
    
    // Check cache
    const cached = await this.cache.get<UserInterestProfile>(cacheKey);
    if (cached) {
      return cached;
    }

    // Build profile from user activity
    const profile = await this.buildUserProfile(userId);

    // Cache for 1 hour
    await this.cache.set(cacheKey, profile, 3600);

    return profile;
  }

  /**
   * Build user interest profile from activity
   */
  private async buildUserProfile(userId: string): Promise<UserInterestProfile> {
    logger.info({ userId }, 'Building user interest profile');

    // Get user's engagement history
    const likedPosts = await this.postRepository.findLikedByUser(userId, { limit: 100 });
    const commentedPosts = await this.postRepository.findCommentedByUser(userId, { limit: 100 });
    const sharedPosts = await this.postRepository.findSharedByUser(userId, { limit: 50 });

    // Extract topics from engaged posts
    const allPosts = [...likedPosts, ...commentedPosts, ...sharedPosts];
    const interests = this.extractInterests(allPosts);

    // Analyze engagement patterns
    const engagementHistory = this.analyzeEngagementPatterns(allPosts);

    // Find similar users (collaborative filtering)
    const similarUsers = await this.findSimilarUsers(userId, interests);

    return {
      userId,
      interests,
      engagementHistory,
      similarUsers,
      lastUpdated: new Date(),
    };
  }

  /**
   * Extract interest vectors from posts using TF-IDF
   */
  private extractInterests(posts: Post[]): InterestVector[] {
    // Count topic frequency
    const topicCounts = new Map<string, number>();
    const topicPostCounts = new Map<string, number>();

    for (const post of posts) {
      const topics = [
        ...(post.tags || []),
        ...(post.category ? [post.category] : []),
      ];

      const uniqueTopics = new Set(topics);
      
      for (const topic of topics) {
        topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
      }

      for (const topic of uniqueTopics) {
        topicPostCounts.set(topic, (topicPostCounts.get(topic) || 0) + 1);
      }
    }

    // Calculate TF-IDF scores
    const totalPosts = posts.length;
    const interests: InterestVector[] = [];

    for (const [topic, count] of topicCounts.entries()) {
      const tf = count / totalPosts; // Term frequency
      const df = topicPostCounts.get(topic) || 0; // Document frequency
      const idf = Math.log(totalPosts / (df + 1)); // Inverse document frequency
      
      const tfidf = tf * idf;

      interests.push({
        topic,
        weight: Math.min(1, tfidf), // Normalize to 0-1
        confidence: Math.min(1, df / 10), // More posts = higher confidence
      });
    }

    // Sort by weight and take top 50
    return interests
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 50);
  }

  /**
   * Analyze user's engagement patterns
   */
  private analyzeEngagementPatterns(posts: Post[]): EngagementPattern[] {
    // Group by content type
    const byType = new Map<string, Post[]>();
    
    for (const post of posts) {
      const type = post.type || 'text';
      if (!byType.has(type)) {
        byType.set(type, []);
      }
      byType.get(type)!.push(post);
    }

    const patterns: EngagementPattern[] = [];

    for (const [contentType, typePosts] of byType.entries()) {
      // Calculate average engagement time
      const avgTime = typePosts.reduce((sum, post) => {
        // Estimate based on content length
        const estimatedTime = this.estimateReadTime(post);
        return sum + estimatedTime;
      }, 0) / typePosts.length;

      // Analyze time preferences
      const hourCounts = new Array(24).fill(0);
      const dayCounts = new Array(7).fill(0);

      for (const post of typePosts) {
        const hour = post.createdAt.getHours();
        const day = post.createdAt.getDay();
        hourCounts[hour]++;
        dayCounts[day]++;
      }

      // Find preferred hour
      const preferredHour = hourCounts.indexOf(Math.max(...hourCounts));

      patterns.push({
        contentType: contentType as any,
        averageEngagementTime: avgTime,
        preferredTimeOfDay: preferredHour,
        weekdayPreference: dayCounts,
      });
    }

    return patterns;
  }

  /**
   * Estimate read/view time for a post
   */
  private estimateReadTime(post: Post): number {
    if (post.type === 'video') {
      return post.metadata?.duration || 300; // Default 5 minutes
    }

    if (post.type === 'image') {
      return 30; // 30 seconds
    }

    // Text post - estimate based on word count
    const wordCount = (post.body || '').split(/\s+/).length;
    const wordsPerMinute = 200;
    return (wordCount / wordsPerMinute) * 60;
  }

  /**
   * Find similar users using collaborative filtering
   */
  private async findSimilarUsers(
    userId: string,
    interests: InterestVector[],
  ): Promise<string[]> {
    // In production, use proper collaborative filtering algorithm:
    // - User-user similarity (cosine similarity of interest vectors)
    // - Matrix factorization (SVD, ALS)
    // - Neural collaborative filtering

    // Simplified version: Find users with overlapping interests
    const topInterests = interests.slice(0, 10).map(i => i.topic);
    
    try {
      const similarUsers = await this.postRepository.findUsersWithInterests(topInterests, {
        limit: 20,
        excludeUserId: userId,
      });

      return similarUsers;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to find similar users');
      return [];
    }
  }

  /**
   * Get content-based recommendations
   */
  private async getContentBasedRecommendations(
    profile: UserInterestProfile,
    limit: number,
    cursor?: string,
  ): Promise<PersonalizedPost[]> {
    // Get top interests
    const topInterests = profile.interests
      .filter(i => i.confidence > 0.3)
      .slice(0, 10)
      .map(i => i.topic);

    if (topInterests.length === 0) {
      return [];
    }

    // Find posts with matching tags
    const posts = await this.postRepository.findByTags(topInterests, {
      limit: limit * 2,
      cursor,
    });

    return posts.map(post => {
      const matchReasons: string[] = [];
      let relevanceScore = 0;

      // Calculate relevance based on interest matches
      for (const interest of profile.interests) {
        if (post.tags?.includes(interest.topic) || post.category === interest.topic) {
          relevanceScore += interest.weight * interest.confidence;
          matchReasons.push(`Matches your interest in ${interest.topic}`);
        }
      }

      // Boost based on content type preference
      const typePattern = profile.engagementHistory.find(
        p => p.contentType === post.type
      );
      if (typePattern) {
        relevanceScore *= 1.2;
        matchReasons.push(`You often engage with ${post.type} content`);
      }

      return {
        ...post,
        relevanceScore,
        matchReasons,
      };
    });
  }

  /**
   * Get collaborative filtering recommendations
   */
  private async getCollaborativeRecommendations(
    profile: UserInterestProfile,
    limit: number,
    cursor?: string,
  ): Promise<PersonalizedPost[]> {
    if (profile.similarUsers.length === 0) {
      return [];
    }

    // Get posts liked by similar users
    const posts = await this.postRepository.findLikedByUsers(profile.similarUsers, {
      limit: limit * 2,
      cursor,
    });

    return posts.map(post => {
      // Count how many similar users liked this post
      const likingUsers = profile.similarUsers.filter(userId =>
        post.metrics?.likedBy?.includes(userId)
      );

      const relevanceScore = (likingUsers.length / profile.similarUsers.length) * 100;

      return {
        ...post,
        relevanceScore,
        matchReasons: [`Liked by ${likingUsers.length} users similar to you`],
        similarUsers: likingUsers,
      };
    });
  }

  /**
   * Remove duplicate posts
   */
  private deduplicatePosts(posts: PersonalizedPost[]): PersonalizedPost[] {
    const seen = new Map<string, PersonalizedPost>();

    for (const post of posts) {
      const existing = seen.get(post.id);
      
      if (!existing || post.relevanceScore > existing.relevanceScore) {
        // Merge match reasons
        if (existing) {
          post.matchReasons = [
            ...new Set([...post.matchReasons, ...existing.matchReasons]),
          ];
        }
        seen.set(post.id, post);
      }
    }

    return Array.from(seen.values());
  }

  /**
   * Rank posts by relevance score
   */
  private rankByRelevance(
    posts: PersonalizedPost[],
    profile: UserInterestProfile,
  ): PersonalizedPost[] {
    return posts.sort((a, b) => {
      // Primary sort: relevance score
      if (b.relevanceScore !== a.relevanceScore) {
        return b.relevanceScore - a.relevanceScore;
      }

      // Secondary sort: recency
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
  }

  /**
   * Get seen post IDs for a user
   */
  private async getSeenPostIds(userId: string): Promise<Set<string>> {
    const key = `user:${userId}:seen_posts`;
    const seenIds = await this.cache.get<string[]>(key) || [];
    return new Set(seenIds);
  }

  /**
   * Mark posts as seen
   */
  private async markPostsAsSeen(userId: string, postIds: string[]): Promise<void> {
    const key = `user:${userId}:seen_posts`;
    const existing = await this.cache.get<string[]>(key) || [];
    
    // Add new IDs and keep last 1000
    const updated = [...new Set([...existing, ...postIds])].slice(-1000);
    
    // Cache for 7 days
    await this.cache.set(key, updated, 7 * 24 * 3600);
  }

  /**
   * Generate cursor for pagination
   */
  private generateCursor(post: PersonalizedPost): string {
    return Buffer.from(`${post.id}:${post.createdAt.getTime()}`).toString('base64');
  }
}
