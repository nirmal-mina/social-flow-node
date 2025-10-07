/**
 * Get Trending Posts Use Case
 * Discover viral content with engagement-based scoring
 */

import { logger } from '@observability/logger.js';
import type { PostRepository, CacheService } from '@domain/repositories/index.js';
import type { Post } from '@domain/entities/post.js';

export interface GetTrendingPostsRequest {
  timeWindow?: 'hour' | 'day' | 'week' | 'month';
  category?: string;
  limit?: number;
  cursor?: string;
  minEngagement?: number;
}

export interface TrendingPost extends Post {
  trendingScore: number;
  engagementVelocity: number; // Engagement per hour
  rank: number;
  percentileRank: number; // 0-100 (higher = more viral)
}

export interface GetTrendingPostsResponse {
  posts: TrendingPost[];
  nextCursor?: string;
  timeWindow: string;
  totalTrendingPosts: number;
}

/**
 * Engagement weights for trending algorithm
 */
const ENGAGEMENT_WEIGHTS = {
  views: 0.01,      // 1% weight per view
  likes: 1,         // 100% weight per like
  shares: 3,        // 300% weight per share (viral signal)
  comments: 5,      // 500% weight per comment (engagement signal)
  bookmarks: 2,     // 200% weight per bookmark
};

/**
 * Author reputation bonuses
 */
const REPUTATION_BONUS = {
  verified: 1.20,   // +20% for verified accounts
  highFollower: 1.10, // +10% for accounts with > 10K followers
};

/**
 * Get Trending Posts Use Case
 * Engagement scoring with time decay
 */
export class GetTrendingPostsUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly cache: CacheService,
  ) {}

  async execute(request: GetTrendingPostsRequest): Promise<GetTrendingPostsResponse> {
    const {
      timeWindow = 'day',
      category,
      limit = 20,
      cursor,
      minEngagement = 10,
    } = request;

    logger.info({ timeWindow, category, limit }, 'Fetching trending posts');

    try {
      // Check cache
      const cacheKey = this.getCacheKey(timeWindow, category, cursor);
      const cached = await this.cache.get<GetTrendingPostsResponse>(cacheKey);
      
      if (cached) {
        logger.debug({ timeWindow, category }, 'Trending posts served from cache');
        return cached;
      }

      // Calculate time range
      const since = this.getTimeWindowStart(timeWindow);

      // Fetch posts with high engagement in time window
      const posts = await this.postRepository.findByTimeRange(since, new Date(), {
        category,
        minEngagement,
        limit: limit * 3, // Fetch extra for scoring
        cursor,
      });

      if (posts.length === 0) {
        return {
          posts: [],
          timeWindow,
          totalTrendingPosts: 0,
        };
      }

      // Calculate trending scores
      const scoredPosts = await this.calculateTrendingScores(posts);

      // Sort by trending score
      const sortedPosts = scoredPosts.sort((a, b) => b.trendingScore - a.trendingScore);

      // Add ranks and percentiles
      const rankedPosts = this.addRanks(sortedPosts);

      // Take top N
      const finalPosts = rankedPosts.slice(0, limit);

      // Generate cursor
      const nextCursor = finalPosts.length === limit
        ? this.generateCursor(finalPosts[finalPosts.length - 1])
        : undefined;

      const response: GetTrendingPostsResponse = {
        posts: finalPosts,
        nextCursor,
        timeWindow,
        totalTrendingPosts: sortedPosts.length,
      };

      // Cache for 5 minutes (trending changes frequently)
      await this.cache.set(cacheKey, response, 300);

      logger.info({
        timeWindow,
        category,
        postCount: finalPosts.length,
        topScore: finalPosts[0]?.trendingScore,
      }, 'Trending posts fetched successfully');

      return response;
    } catch (error) {
      logger.error({ error, timeWindow, category }, 'Failed to fetch trending posts');
      throw error;
    }
  }

  /**
   * Calculate trending scores for posts
   */
  private async calculateTrendingScores(posts: Post[]): Promise<TrendingPost[]> {
    const now = Date.now();

    const scored: TrendingPost[] = [];

    for (const post of posts) {
      // Calculate post age in hours
      const ageInHours = (now - post.createdAt.getTime()) / (1000 * 60 * 60);
      
      if (ageInHours === 0) continue; // Skip posts with 0 age

      // Calculate raw engagement score
      const engagementScore = this.calculateEngagementScore(post);

      // Calculate engagement velocity (engagement per hour)
      const velocity = engagementScore / ageInHours;

      // Apply time decay (exponential decay with 24-hour half-life)
      const decayFactor = Math.pow(0.5, ageInHours / 24);

      // Calculate base trending score
      let trendingScore = velocity * decayFactor;

      // Apply author reputation bonus
      trendingScore *= await this.getReputationMultiplier(post.userId);

      // Boost video content slightly (more engaging)
      if (post.type === 'video') {
        trendingScore *= 1.15;
      }

      // Penalty for very old posts in short time windows
      if (ageInHours > 48) {
        trendingScore *= 0.8;
      }

      scored.push({
        ...post,
        trendingScore: Math.round(trendingScore * 100) / 100, // Round to 2 decimals
        engagementVelocity: Math.round(velocity * 100) / 100,
        rank: 0, // Will be set later
        percentileRank: 0, // Will be set later
      });
    }

    return scored;
  }

  /**
   * Calculate engagement score using weighted metrics
   */
  private calculateEngagementScore(post: Post): number {
    const metrics = post.metrics || {
      views: 0,
      likes: 0,
      shares: 0,
      comments: 0,
      bookmarks: 0,
    };

    const score =
      (metrics.views || 0) * ENGAGEMENT_WEIGHTS.views +
      (metrics.likes || 0) * ENGAGEMENT_WEIGHTS.likes +
      (metrics.shares || 0) * ENGAGEMENT_WEIGHTS.shares +
      (metrics.comments || 0) * ENGAGEMENT_WEIGHTS.comments +
      (metrics.bookmarks || 0) * ENGAGEMENT_WEIGHTS.bookmarks;

    return score;
  }

  /**
   * Get reputation multiplier for author
   */
  private async getReputationMultiplier(userId: string): Promise<number> {
    try {
      // Check if user is verified
      const userKey = `user:${userId}:reputation`;
      const cached = await this.cache.get<{ verified: boolean; followerCount: number }>(userKey);

      if (!cached) {
        // In production, fetch from UserRepository
        return 1.0; // No bonus
      }

      let multiplier = 1.0;

      if (cached.verified) {
        multiplier *= REPUTATION_BONUS.verified;
      }

      if (cached.followerCount > 10000) {
        multiplier *= REPUTATION_BONUS.highFollower;
      }

      return multiplier;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to get reputation multiplier');
      return 1.0;
    }
  }

  /**
   * Add ranks and percentile ranks to posts
   */
  private addRanks(posts: TrendingPost[]): TrendingPost[] {
    const total = posts.length;

    return posts.map((post, index) => ({
      ...post,
      rank: index + 1,
      percentileRank: Math.round(((total - index) / total) * 100),
    }));
  }

  /**
   * Get time window start date
   */
  private getTimeWindowStart(window: string): Date {
    const now = new Date();

    switch (window) {
      case 'hour':
        return new Date(now.getTime() - 60 * 60 * 1000);
      case 'day':
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
      case 'week':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case 'month':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      default:
        return new Date(now.getTime() - 24 * 60 * 60 * 1000); // Default to day
    }
  }

  /**
   * Generate cache key
   */
  private getCacheKey(timeWindow: string, category?: string, cursor?: string): string {
    const parts = ['trending', timeWindow];
    if (category) parts.push(category);
    if (cursor) parts.push(cursor);
    return parts.join(':');
  }

  /**
   * Generate cursor for pagination
   */
  private generateCursor(post: TrendingPost): string {
    return Buffer.from(`${post.id}:${post.trendingScore}`).toString('base64');
  }
}
