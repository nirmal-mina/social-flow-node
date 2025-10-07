/**
 * Generate Feed Use Case
 * Creates a hybrid feed by blending multiple content sources
 */

import { logger } from '@observability/logger.js';
import type { PostRepository, FollowRepository, CacheService } from '@domain/repositories/index.js';
import type { Post } from '@domain/entities/post.js';

export interface GenerateFeedRequest {
  userId: string;
  limit?: number;
  cursor?: string;
  includePromoted?: boolean;
  location?: {
    latitude: number;
    longitude: number;
    radius: number; // kilometers
  };
}

export interface FeedPost extends Post {
  score: number;
  source: 'following' | 'trending' | 'personalized' | 'local' | 'promoted';
  reason?: string; // Why this post is shown
}

export interface GenerateFeedResponse {
  posts: FeedPost[];
  nextCursor?: string;
  sources: {
    following: number;
    trending: number;
    personalized: number;
    local: number;
    promoted: number;
  };
}

/**
 * Feed weights configuration
 */
const FEED_WEIGHTS = {
  following: 0.50,      // 50% - Posts from followed users
  trending: 0.20,       // 20% - Viral content
  personalized: 0.20,   // 20% - ML recommendations
  local: 0.05,          // 5% - Nearby content
  promoted: 0.05,       // 5% - Sponsored posts
};

/**
 * Generate Feed Use Case
 * Hybrid recommendation algorithm combining multiple signals
 */
export class GenerateFeedUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly followRepository: FollowRepository,
    private readonly cache: CacheService,
  ) {}

  async execute(request: GenerateFeedRequest): Promise<GenerateFeedResponse> {
    const {
      userId,
      limit = 20,
      cursor,
      includePromoted = true,
      location,
    } = request;

    logger.info({ userId, limit, cursor }, 'Generating hybrid feed');

    try {
      // Check cache first (15-minute TTL)
      const cacheKey = this.getCacheKey(userId, cursor);
      const cached = await this.cache.get<GenerateFeedResponse>(cacheKey);
      
      if (cached) {
        logger.debug({ userId }, 'Feed served from cache');
        return cached;
      }

      // Calculate how many posts to fetch from each source
      const distribution = this.calculateDistribution(limit, includePromoted);

      // Fetch posts from all sources in parallel
      const [followingPosts, trendingPosts, personalizedPosts, localPosts, promotedPosts] = 
        await Promise.all([
          this.fetchFollowingPosts(userId, distribution.following, cursor),
          this.fetchTrendingPosts(distribution.trending, cursor),
          this.fetchPersonalizedPosts(userId, distribution.personalized, cursor),
          location ? this.fetchLocalPosts(location, distribution.local, cursor) : [],
          includePromoted ? this.fetchPromotedPosts(userId, distribution.promoted, cursor) : [],
        ]);

      // Merge and rank posts
      const allPosts = [
        ...followingPosts,
        ...trendingPosts,
        ...personalizedPosts,
        ...localPosts,
        ...promotedPosts,
      ];

      // Remove duplicates (same post from multiple sources)
      const uniquePosts = this.deduplicatePosts(allPosts);

      // Sort by score and apply diversity
      const rankedPosts = this.rankPosts(uniquePosts);

      // Take top N posts
      const finalPosts = rankedPosts.slice(0, limit);

      // Generate next cursor
      const nextCursor = finalPosts.length === limit
        ? this.generateCursor(finalPosts[finalPosts.length - 1])
        : undefined;

      // Calculate source distribution
      const sources = this.calculateSourceDistribution(finalPosts);

      const response: GenerateFeedResponse = {
        posts: finalPosts,
        nextCursor,
        sources,
      };

      // Cache for 15 minutes
      await this.cache.set(cacheKey, response, 900);

      logger.info({
        userId,
        postCount: finalPosts.length,
        sources,
      }, 'Feed generated successfully');

      return response;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to generate feed');
      throw error;
    }
  }

  /**
   * Calculate distribution of posts across sources
   */
  private calculateDistribution(limit: number, includePromoted: boolean): Record<string, number> {
    const weights = { ...FEED_WEIGHTS };
    
    // If promoted posts disabled, redistribute weight
    if (!includePromoted) {
      weights.promoted = 0;
      const redistribution = FEED_WEIGHTS.promoted / 4;
      weights.following += redistribution;
      weights.trending += redistribution;
      weights.personalized += redistribution;
      weights.local += redistribution;
    }

    return {
      following: Math.ceil(limit * weights.following),
      trending: Math.ceil(limit * weights.trending),
      personalized: Math.ceil(limit * weights.personalized),
      local: Math.ceil(limit * weights.local),
      promoted: Math.ceil(limit * weights.promoted),
    };
  }

  /**
   * Fetch posts from followed users
   */
  private async fetchFollowingPosts(
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<FeedPost[]> {
    try {
      // Get followed user IDs
      const follows = await this.followRepository.findFollowing(userId);
      const followedUserIds = follows.map(f => f.followingId);

      if (followedUserIds.length === 0) {
        return [];
      }

      // Fetch recent posts from followed users
      const posts = await this.postRepository.findByUserIds(followedUserIds, {
        limit: limit * 2, // Fetch extra for filtering
        cursor,
      });

      // Score posts (recent posts get higher scores)
      return posts.map(post => ({
        ...post,
        score: this.calculateFollowingScore(post),
        source: 'following' as const,
        reason: 'From someone you follow',
      }));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to fetch following posts');
      return [];
    }
  }

  /**
   * Fetch trending posts (viral content)
   */
  private async fetchTrendingPosts(
    limit: number,
    cursor?: string,
  ): Promise<FeedPost[]> {
    try {
      // Get posts from last 24 hours with high engagement
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      const posts = await this.postRepository.findTrending({
        since: oneDayAgo,
        limit: limit * 2,
        cursor,
      });

      return posts.map(post => ({
        ...post,
        score: this.calculateTrendingScore(post),
        source: 'trending' as const,
        reason: 'Trending now',
      }));
    } catch (error) {
      logger.error({ error }, 'Failed to fetch trending posts');
      return [];
    }
  }

  /**
   * Fetch personalized recommendations
   */
  private async fetchPersonalizedPosts(
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<FeedPost[]> {
    try {
      // Get user's interest profile from cache
      const interests = await this.getUserInterests(userId);
      
      if (!interests || interests.length === 0) {
        return [];
      }

      // Find posts matching user interests
      const posts = await this.postRepository.findByTags(interests, {
        limit: limit * 2,
        cursor,
      });

      return posts.map(post => ({
        ...post,
        score: this.calculatePersonalizedScore(post, interests),
        source: 'personalized' as const,
        reason: 'Based on your interests',
      }));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to fetch personalized posts');
      return [];
    }
  }

  /**
   * Fetch local posts (nearby content)
   */
  private async fetchLocalPosts(
    location: { latitude: number; longitude: number; radius: number },
    limit: number,
    cursor?: string,
  ): Promise<FeedPost[]> {
    try {
      const posts = await this.postRepository.findNearby(
        location.latitude,
        location.longitude,
        location.radius,
        {
          limit: limit * 2,
          cursor,
        },
      );

      return posts.map(post => ({
        ...post,
        score: this.calculateLocalScore(post, location),
        source: 'local' as const,
        reason: 'Nearby content',
      }));
    } catch (error) {
      logger.error({ error, location }, 'Failed to fetch local posts');
      return [];
    }
  }

  /**
   * Fetch promoted posts (sponsored content)
   */
  private async fetchPromotedPosts(
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<FeedPost[]> {
    try {
      // Get active ad campaigns targeting this user
      const posts = await this.postRepository.findPromoted(userId, {
        limit,
        cursor,
      });

      return posts.map(post => ({
        ...post,
        score: this.calculatePromotedScore(post),
        source: 'promoted' as const,
        reason: 'Sponsored',
      }));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to fetch promoted posts');
      return [];
    }
  }

  /**
   * Calculate score for posts from followed users
   * Recent posts get higher scores
   */
  private calculateFollowingScore(post: Post): number {
    const ageInHours = (Date.now() - post.createdAt.getTime()) / (1000 * 60 * 60);
    const recencyScore = Math.max(0, 100 - ageInHours); // Decay over time
    const engagementScore = this.calculateEngagementScore(post);
    
    return recencyScore * 0.7 + engagementScore * 0.3;
  }

  /**
   * Calculate trending score
   * Engagement velocity (recent engagement rate) is key
   */
  private calculateTrendingScore(post: Post): number {
    const ageInHours = (Date.now() - post.createdAt.getTime()) / (1000 * 60 * 60);
    
    if (ageInHours === 0) return 0;

    // Calculate engagement per hour
    const totalEngagement = 
      (post.metrics?.likes || 0) * 1 +
      (post.metrics?.shares || 0) * 3 +
      (post.metrics?.comments || 0) * 5 +
      (post.metrics?.views || 0) * 0.01;

    const velocity = totalEngagement / ageInHours;

    // Apply time decay (exponential with 24-hour half-life)
    const decayFactor = Math.pow(0.5, ageInHours / 24);

    return velocity * decayFactor * 100;
  }

  /**
   * Calculate personalized score
   * Match post tags with user interests
   */
  private calculatePersonalizedScore(post: Post, userInterests: string[]): number {
    const postTags = post.tags || [];
    
    // Count matching interests
    const matches = postTags.filter(tag => 
      userInterests.some(interest => 
        interest.toLowerCase() === tag.toLowerCase()
      )
    ).length;

    const matchRatio = postTags.length > 0 ? matches / postTags.length : 0;
    const engagementScore = this.calculateEngagementScore(post);

    return matchRatio * 60 + engagementScore * 0.4;
  }

  /**
   * Calculate local score
   * Closer posts get higher scores
   */
  private calculateLocalScore(
    post: Post,
    userLocation: { latitude: number; longitude: number },
  ): number {
    if (!post.location) return 0;

    // Calculate distance (simplified - use proper geospatial calculation in production)
    const distance = this.calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      post.location.latitude,
      post.location.longitude,
    );

    // Closer = higher score (max 100 for < 1km, decay to 0 at 50km)
    const proximityScore = Math.max(0, 100 - (distance / 50) * 100);
    const engagementScore = this.calculateEngagementScore(post);

    return proximityScore * 0.6 + engagementScore * 0.4;
  }

  /**
   * Calculate promoted score
   * Based on bid amount and relevance
   */
  private calculatePromotedScore(post: Post): number {
    // In production, consider:
    // - Advertiser bid amount
    // - User's likelihood to engage (CTR prediction)
    // - Ad quality score
    // - Frequency capping
    
    return 50; // Base score for promoted content
  }

  /**
   * Calculate engagement score for a post
   */
  private calculateEngagementScore(post: Post): number {
    const metrics = post.metrics || { likes: 0, shares: 0, comments: 0, views: 0 };
    
    // Weighted engagement
    const score = 
      metrics.likes * 1 +
      metrics.shares * 3 +
      metrics.comments * 5 +
      metrics.views * 0.01;

    // Normalize to 0-100 range
    return Math.min(100, score / 10);
  }

  /**
   * Remove duplicate posts (same post from multiple sources)
   */
  private deduplicatePosts(posts: FeedPost[]): FeedPost[] {
    const seen = new Map<string, FeedPost>();

    for (const post of posts) {
      const existing = seen.get(post.id);
      
      if (!existing || post.score > existing.score) {
        // Keep highest scoring version
        seen.set(post.id, post);
      }
    }

    return Array.from(seen.values());
  }

  /**
   * Rank posts by score and apply diversity
   */
  private rankPosts(posts: FeedPost[]): FeedPost[] {
    // Sort by score (descending)
    const sorted = [...posts].sort((a, b) => b.score - a.score);

    // Apply diversity - don't show too many posts from same user/source consecutively
    const diversified: FeedPost[] = [];
    const recentAuthors = new Set<string>();
    const recentSources = new Set<string>();

    for (const post of sorted) {
      // Check diversity constraints
      if (recentAuthors.has(post.userId) && diversified.length > 0) {
        // Skip if recent post from same author (unless very high score)
        if (post.score < diversified[diversified.length - 1].score * 1.5) {
          continue;
        }
      }

      diversified.push(post);

      // Track recent authors/sources (sliding window of 3)
      recentAuthors.add(post.userId);
      recentSources.add(post.source);

      if (recentAuthors.size > 3) {
        // Remove oldest
        const toRemove = Array.from(recentAuthors)[0];
        recentAuthors.delete(toRemove);
      }
    }

    return diversified;
  }

  /**
   * Calculate source distribution in final feed
   */
  private calculateSourceDistribution(posts: FeedPost[]): Record<string, number> {
    const counts = {
      following: 0,
      trending: 0,
      personalized: 0,
      local: 0,
      promoted: 0,
    };

    for (const post of posts) {
      counts[post.source]++;
    }

    return counts;
  }

  /**
   * Get user's interests from cache
   */
  private async getUserInterests(userId: string): Promise<string[]> {
    const key = `user:${userId}:interests`;
    const interests = await this.cache.get<string[]>(key);
    
    if (!interests) {
      // In production, calculate from:
      // - Posts user has liked/shared
      // - Hashtags user follows
      // - Categories user engages with
      return [];
    }

    return interests;
  }

  /**
   * Calculate distance between two points (Haversine formula)
   */
  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Earth radius in km
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) *
        Math.cos(this.toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  private toRad(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Generate cache key
   */
  private getCacheKey(userId: string, cursor?: string): string {
    return `feed:${userId}:${cursor || 'initial'}`;
  }

  /**
   * Generate cursor for pagination
   */
  private generateCursor(post: FeedPost): string {
    // Encode post ID and timestamp for pagination
    return Buffer.from(`${post.id}:${post.createdAt.getTime()}`).toString('base64');
  }
}
