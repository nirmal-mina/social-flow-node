/**
 * Search Users Use Case
 * Autocomplete and full-text search for users
 */

import { Client } from '@opensearch-project/opensearch';
import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface SearchUsersRequest {
  query: string;
  filters?: {
    verified?: boolean;
    minFollowers?: number;
    location?: {
      latitude: number;
      longitude: number;
      radius: number; // km
    };
  };
  autocomplete?: boolean; // Use prefix matching for autocomplete
  limit?: number;
  cursor?: string;
}

export interface UserSearchResult {
  id: string;
  score: number;
  user: {
    id: string;
    handle: string;
    displayName: string;
    bio?: string;
    avatar?: string;
    verified: boolean;
    followerCount: number;
    followingCount: number;
  };
}

export interface SearchUsersResponse {
  results: UserSearchResult[];
  total: number;
  took: number;
  nextCursor?: string;
}

/**
 * Search Users Use Case
 * Autocomplete and full-text user search
 */
export class SearchUsersUseCase {
  private readonly indexName = 'users';

  constructor(
    private readonly opensearch: Client,
    private readonly cache: CacheService,
  ) {}

  async execute(request: SearchUsersRequest): Promise<SearchUsersResponse> {
    const {
      query,
      filters = {},
      autocomplete = false,
      limit = 20,
      cursor,
    } = request;

    logger.info({ query, filters, autocomplete, limit }, 'Searching users');

    try {
      // Check cache
      const cacheKey = this.getCacheKey(request);
      const cached = await this.cache.get<SearchUsersResponse>(cacheKey);
      
      if (cached) {
        logger.debug({ query }, 'User search results served from cache');
        return cached;
      }

      // Build query
      const searchQuery = this.buildQuery(query, filters, autocomplete, limit, cursor);

      // Execute search
      const startTime = Date.now();
      const response = await this.opensearch.search({
        index: this.indexName,
        body: searchQuery,
      });
      const took = Date.now() - startTime;

      // Parse results
      const results = this.parseResults(response);

      // Generate cursor
      const nextCursor = results.length === limit
        ? this.generateCursor(results[results.length - 1])
        : undefined;

      const searchResponse: SearchUsersResponse = {
        results,
        total: response.body.hits.total.value,
        took,
        nextCursor,
      };

      // Cache autocomplete results for 1 hour, full search for 5 minutes
      const ttl = autocomplete ? 3600 : 300;
      await this.cache.set(cacheKey, searchResponse, ttl);

      logger.info({
        query,
        resultCount: results.length,
        total: searchResponse.total,
        took,
      }, 'User search completed successfully');

      return searchResponse;
    } catch (error) {
      logger.error({ error, query }, 'User search failed');
      throw error;
    }
  }

  /**
   * Build OpenSearch query
   */
  private buildQuery(
    query: string,
    filters: SearchUsersRequest['filters'],
    autocomplete: boolean,
    limit: number,
    cursor?: string,
  ): any {
    const must: any[] = [];
    const filter: any[] = [];

    if (query && query.trim().length > 0) {
      if (autocomplete) {
        // Autocomplete: prefix matching on handle and displayName
        must.push({
          bool: {
            should: [
              {
                match_phrase_prefix: {
                  handle: {
                    query,
                    boost: 3, // Handle has higher priority
                  },
                },
              },
              {
                match_phrase_prefix: {
                  displayName: {
                    query,
                    boost: 2,
                  },
                },
              },
              {
                match: {
                  'displayName.edge_ngram': {
                    query,
                    boost: 1,
                  },
                },
              },
            ],
            minimum_should_match: 1,
          },
        });
      } else {
        // Full search: fuzzy matching
        must.push({
          multi_match: {
            query,
            fields: [
              'handle^3',
              'displayName^2',
              'bio',
            ],
            type: 'best_fields',
            fuzziness: 'AUTO',
            prefix_length: 2,
          },
        });
      }
    } else {
      must.push({ match_all: {} });
    }

    // Apply filters
    if (filters.verified !== undefined) {
      filter.push({ term: { verified: filters.verified } });
    }

    if (filters.minFollowers) {
      filter.push({
        range: {
          followerCount: {
            gte: filters.minFollowers,
          },
        },
      });
    }

    if (filters.location) {
      // Geo-distance filter
      filter.push({
        geo_distance: {
          distance: `${filters.location.radius}km`,
          location: {
            lat: filters.location.latitude,
            lon: filters.location.longitude,
          },
        },
      });
    }

    // Sort: relevance, then follower count as tiebreaker
    const sort = [
      { _score: 'desc' },
      { followerCount: 'desc' },
      { _id: 'asc' }, // Final tiebreaker
    ];

    // Boost verified users
    const functionScore = {
      query: {
        bool: {
          must,
          filter,
        },
      },
      functions: [
        {
          filter: { term: { verified: true } },
          weight: 1.5, // 50% boost for verified
        },
      ],
      score_mode: 'multiply',
      boost_mode: 'multiply',
    };

    const searchAfter = cursor ? this.decodeCursor(cursor) : undefined;

    return {
      query: {
        function_score: functionScore,
      },
      sort,
      size: limit,
      search_after: searchAfter,
      _source: {
        includes: [
          'id',
          'handle',
          'displayName',
          'bio',
          'avatar',
          'verified',
          'followerCount',
          'followingCount',
        ],
      },
    };
  }

  /**
   * Parse results
   */
  private parseResults(response: any): UserSearchResult[] {
    const hits = response.body.hits.hits;

    return hits.map((hit: any) => ({
      id: hit._id,
      score: hit._score,
      user: hit._source,
    }));
  }

  /**
   * Generate cache key
   */
  private getCacheKey(request: SearchUsersRequest): string {
    const key = JSON.stringify(request);
    return `search:users:${Buffer.from(key).toString('base64')}`;
  }

  /**
   * Generate cursor
   */
  private generateCursor(result: UserSearchResult): string {
    const sortValues = [result.score, result.user.followerCount, result.id];
    return Buffer.from(JSON.stringify(sortValues)).toString('base64');
  }

  /**
   * Decode cursor
   */
  private decodeCursor(cursor: string): any[] {
    try {
      return JSON.parse(Buffer.from(cursor, 'base64').toString());
    } catch {
      return [];
    }
  }
}
