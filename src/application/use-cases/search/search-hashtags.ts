/**
 * Search Hashtags Use Case
 * Trending hashtag discovery and analysis
 */

import { Client } from '@opensearch-project/opensearch';
import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface SearchHashtagsRequest {
  query?: string;
  timeWindow?: 'hour' | 'day' | 'week' | 'month';
  limit?: number;
}

export interface HashtagResult {
  hashtag: string;
  postCount: number;
  trendingScore: number;
  recentPostCount: number; // Last 24h
  growth: number; // Percentage growth
  relatedHashtags: string[];
}

export interface SearchHashtagsResponse {
  results: HashtagResult[];
  total: number;
  took: number;
}

/**
 * Search Hashtags Use Case
 * Trending hashtag discovery with co-occurrence analysis
 */
export class SearchHashtagsUseCase {
  private readonly indexName = 'posts';

  constructor(
    private readonly opensearch: Client,
    private readonly cache: CacheService,
  ) {}

  async execute(request: SearchHashtagsRequest): Promise<SearchHashtagsResponse> {
    const {
      query,
      timeWindow = 'day',
      limit = 20,
    } = request;

    logger.info({ query, timeWindow, limit }, 'Searching hashtags');

    try {
      // Check cache
      const cacheKey = this.getCacheKey(request);
      const cached = await this.cache.get<SearchHashtagsResponse>(cacheKey);
      
      if (cached) {
        logger.debug({ query, timeWindow }, 'Hashtag search served from cache');
        return cached;
      }

      let results: HashtagResult[];

      if (query && query.trim().length > 0) {
        // Search for specific hashtag
        results = await this.searchHashtag(query, timeWindow);
      } else {
        // Get trending hashtags
        results = await this.getTrendingHashtags(timeWindow, limit);
      }

      // Get related hashtags for each result
      for (const result of results) {
        result.relatedHashtags = await this.getRelatedHashtags(result.hashtag, 5);
      }

      const response: SearchHashtagsResponse = {
        results: results.slice(0, limit),
        total: results.length,
        took: 0, // Placeholder
      };

      // Cache for 10 minutes
      await this.cache.set(cacheKey, response, 600);

      logger.info({
        query,
        timeWindow,
        resultCount: response.results.length,
      }, 'Hashtag search completed');

      return response;
    } catch (error) {
      logger.error({ error, query }, 'Hashtag search failed');
      throw error;
    }
  }

  /**
   * Search for specific hashtag
   */
  private async searchHashtag(
    query: string,
    timeWindow: string,
  ): Promise<HashtagResult[]> {
    const hashtag = query.startsWith('#') ? query.slice(1) : query;
    
    // Get time range
    const since = this.getTimeWindowStart(timeWindow);
    const now = new Date();

    // Aggregate posts with this hashtag
    const response = await this.opensearch.search({
      index: this.indexName,
      body: {
        size: 0, // We only want aggregations
        query: {
          bool: {
            must: [
              { term: { 'tags.keyword': hashtag } },
              {
                range: {
                  createdAt: {
                    gte: since.toISOString(),
                    lte: now.toISOString(),
                  },
                },
              },
            ],
          },
        },
        aggs: {
          posts_over_time: {
            date_histogram: {
              field: 'createdAt',
              fixed_interval: '1d',
            },
          },
        },
      },
    });

    const totalPosts = response.body.hits.total.value;
    const buckets = response.body.aggregations.posts_over_time.buckets;

    // Calculate recent post count (last 24h)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentBuckets = buckets.filter((b: any) => 
      new Date(b.key_as_string) >= oneDayAgo
    );
    const recentPostCount = recentBuckets.reduce((sum: number, b: any) => sum + b.doc_count, 0);

    // Calculate growth
    const previousCount = totalPosts - recentPostCount;
    const growth = previousCount > 0 
      ? ((recentPostCount - previousCount) / previousCount) * 100
      : 100;

    // Calculate trending score
    const trendingScore = this.calculateTrendingScore(recentPostCount, growth);

    return [{
      hashtag: `#${hashtag}`,
      postCount: totalPosts,
      trendingScore,
      recentPostCount,
      growth: Math.round(growth),
      relatedHashtags: [],
    }];
  }

  /**
   * Get trending hashtags
   */
  private async getTrendingHashtags(
    timeWindow: string,
    limit: number,
  ): Promise<HashtagResult[]> {
    const since = this.getTimeWindowStart(timeWindow);
    const now = new Date();

    // Aggregate hashtags with post counts
    const response = await this.opensearch.search({
      index: this.indexName,
      body: {
        size: 0,
        query: {
          range: {
            createdAt: {
              gte: since.toISOString(),
              lte: now.toISOString(),
            },
          },
        },
        aggs: {
          hashtags: {
            terms: {
              field: 'tags.keyword',
              size: limit * 3, // Get extra for filtering
              order: { _count: 'desc' },
            },
            aggs: {
              recent_posts: {
                filter: {
                  range: {
                    createdAt: {
                      gte: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const buckets = response.body.aggregations.hashtags.buckets;

    const results: HashtagResult[] = buckets.map((bucket: any) => {
      const postCount = bucket.doc_count;
      const recentPostCount = bucket.recent_posts.doc_count;
      const previousCount = postCount - recentPostCount;
      
      const growth = previousCount > 0
        ? ((recentPostCount - previousCount) / previousCount) * 100
        : 100;

      const trendingScore = this.calculateTrendingScore(recentPostCount, growth);

      return {
        hashtag: `#${bucket.key}`,
        postCount,
        trendingScore,
        recentPostCount,
        growth: Math.round(growth),
        relatedHashtags: [],
      };
    });

    // Sort by trending score
    return results.sort((a, b) => b.trendingScore - a.trendingScore);
  }

  /**
   * Get related hashtags using co-occurrence analysis
   */
  private async getRelatedHashtags(
    hashtag: string,
    limit: number,
  ): Promise<string[]> {
    const tag = hashtag.startsWith('#') ? hashtag.slice(1) : hashtag;

    try {
      // Find posts with this hashtag
      const response = await this.opensearch.search({
        index: this.indexName,
        body: {
          size: 0,
          query: {
            bool: {
              must: [
                { term: { 'tags.keyword': tag } },
                {
                  range: {
                    createdAt: {
                      gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
                    },
                  },
                },
              ],
            },
          },
          aggs: {
            related_tags: {
              terms: {
                field: 'tags.keyword',
                size: limit + 1, // +1 to exclude the original tag
                order: { _count: 'desc' },
              },
            },
          },
        },
      });

      const buckets = response.body.aggregations.related_tags.buckets;

      return buckets
        .map((b: any) => `#${b.key}`)
        .filter((t: string) => t !== hashtag)
        .slice(0, limit);
    } catch (error) {
      logger.error({ error, hashtag }, 'Failed to get related hashtags');
      return [];
    }
  }

  /**
   * Calculate trending score
   */
  private calculateTrendingScore(recentPostCount: number, growth: number): number {
    // Score based on:
    // 1. Volume (recent post count)
    // 2. Growth rate
    
    const volumeScore = Math.log10(recentPostCount + 1) * 10;
    const growthScore = Math.min(100, Math.max(-100, growth));
    
    return Math.round(volumeScore * 0.6 + growthScore * 0.4);
  }

  /**
   * Get time window start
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
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }
  }

  /**
   * Generate cache key
   */
  private getCacheKey(request: SearchHashtagsRequest): string {
    const key = JSON.stringify(request);
    return `search:hashtags:${Buffer.from(key).toString('base64')}`;
  }
}
