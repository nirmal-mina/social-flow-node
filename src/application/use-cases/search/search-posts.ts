/**
 * Search Posts Use Case
 * Full-text search with fuzzy matching and filters
 */

import { Client } from '@opensearch-project/opensearch';
import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface SearchPostsRequest {
  query: string;
  filters?: {
    userId?: string;
    category?: string;
    contentType?: 'text' | 'image' | 'video' | 'livestream';
    tags?: string[];
    dateRange?: {
      from: Date;
      to: Date;
    };
    minEngagement?: number;
    verifiedOnly?: boolean;
  };
  sort?: 'relevance' | 'date' | 'engagement';
  limit?: number;
  cursor?: string;
}

export interface SearchResult {
  id: string;
  score: number; // Relevance score
  highlight?: {
    title?: string[];
    body?: string[];
  };
  post: any; // Full post object
}

export interface SearchPostsResponse {
  results: SearchResult[];
  total: number;
  took: number; // Query time in ms
  nextCursor?: string;
  suggestions?: string[]; // Did you mean suggestions
}

/**
 * Search Posts Use Case
 * Uses OpenSearch for fast, full-text search
 */
export class SearchPostsUseCase {
  private readonly indexName = 'posts';

  constructor(
    private readonly opensearch: Client,
    private readonly cache: CacheService,
  ) {}

  async execute(request: SearchPostsRequest): Promise<SearchPostsResponse> {
    const {
      query,
      filters = {},
      sort = 'relevance',
      limit = 20,
      cursor,
    } = request;

    logger.info({ query, filters, sort, limit }, 'Searching posts');

    try {
      // Check cache for popular queries
      const cacheKey = this.getCacheKey(request);
      const cached = await this.cache.get<SearchPostsResponse>(cacheKey);
      
      if (cached) {
        logger.debug({ query }, 'Search results served from cache');
        return cached;
      }

      // Build OpenSearch query
      const searchQuery = this.buildQuery(query, filters, sort, limit, cursor);

      // Execute search
      const startTime = Date.now();
      const response = await this.opensearch.search({
        index: this.indexName,
        body: searchQuery,
      });
      const took = Date.now() - startTime;

      // Parse results
      const results = this.parseResults(response);

      // Generate suggestions for typos
      const suggestions = await this.generateSuggestions(query, response);

      // Generate cursor for pagination
      const nextCursor = results.length === limit
        ? this.generateCursor(results[results.length - 1])
        : undefined;

      const searchResponse: SearchPostsResponse = {
        results,
        total: response.body.hits.total.value,
        took,
        nextCursor,
        suggestions,
      };

      // Cache for 5 minutes (search results change frequently)
      await this.cache.set(cacheKey, searchResponse, 300);

      logger.info({
        query,
        resultCount: results.length,
        total: searchResponse.total,
        took,
      }, 'Search completed successfully');

      return searchResponse;
    } catch (error) {
      logger.error({ error, query }, 'Search failed');
      throw error;
    }
  }

  /**
   * Build OpenSearch query DSL
   */
  private buildQuery(
    query: string,
    filters: SearchPostsRequest['filters'],
    sort: string,
    limit: number,
    cursor?: string,
  ): any {
    const must: any[] = [];
    const filter: any[] = [];

    // Full-text search with fuzzy matching
    if (query && query.trim().length > 0) {
      must.push({
        multi_match: {
          query,
          fields: [
            'title^3',      // Title has 3x weight
            'body^2',       // Body has 2x weight
            'tags^1.5',     // Tags have 1.5x weight
            'category',
          ],
          type: 'best_fields',
          fuzziness: 'AUTO', // Automatic fuzzy matching
          prefix_length: 2,  // Don't fuzzy match first 2 chars
          operator: 'or',
        },
      });
    } else {
      // If no query, match all
      must.push({ match_all: {} });
    }

    // Apply filters
    if (filters.userId) {
      filter.push({ term: { userId: filters.userId } });
    }

    if (filters.category) {
      filter.push({ term: { category: filters.category } });
    }

    if (filters.contentType) {
      filter.push({ term: { type: filters.contentType } });
    }

    if (filters.tags && filters.tags.length > 0) {
      filter.push({ terms: { tags: filters.tags } });
    }

    if (filters.dateRange) {
      filter.push({
        range: {
          createdAt: {
            gte: filters.dateRange.from.toISOString(),
            lte: filters.dateRange.to.toISOString(),
          },
        },
      });
    }

    if (filters.minEngagement) {
      filter.push({
        range: {
          'metrics.totalEngagement': {
            gte: filters.minEngagement,
          },
        },
      });
    }

    if (filters.verifiedOnly) {
      filter.push({ term: { 'author.verified': true } });
    }

    // Build sort
    const sortClause: any[] = [];
    
    if (sort === 'relevance') {
      sortClause.push({ _score: 'desc' });
    } else if (sort === 'date') {
      sortClause.push({ createdAt: 'desc' });
    } else if (sort === 'engagement') {
      sortClause.push({ 'metrics.totalEngagement': 'desc' });
    }

    // Always add tiebreaker
    sortClause.push({ _id: 'asc' });

    // Build search_after cursor
    const searchAfter = cursor ? this.decodeCursor(cursor) : undefined;

    return {
      query: {
        bool: {
          must,
          filter,
        },
      },
      sort: sortClause,
      size: limit,
      search_after: searchAfter,
      highlight: {
        fields: {
          title: {
            pre_tags: ['<mark>'],
            post_tags: ['</mark>'],
            fragment_size: 150,
            number_of_fragments: 3,
          },
          body: {
            pre_tags: ['<mark>'],
            post_tags: ['</mark>'],
            fragment_size: 150,
            number_of_fragments: 3,
          },
        },
      },
      _source: true, // Return full document
    };
  }

  /**
   * Parse OpenSearch response
   */
  private parseResults(response: any): SearchResult[] {
    const hits = response.body.hits.hits;

    return hits.map((hit: any) => ({
      id: hit._id,
      score: hit._score,
      highlight: hit.highlight,
      post: hit._source,
    }));
  }

  /**
   * Generate search suggestions for typos
   */
  private async generateSuggestions(query: string, response: any): Promise<string[]> {
    // If we have results, no need for suggestions
    if (response.body.hits.total.value > 0) {
      return [];
    }

    try {
      // Use OpenSearch's suggest API
      const suggestResponse = await this.opensearch.search({
        index: this.indexName,
        body: {
          suggest: {
            text: query,
            simple_phrase: {
              phrase: {
                field: 'title',
                size: 3,
                gram_size: 2,
                direct_generator: [{
                  field: 'title',
                  suggest_mode: 'always',
                }],
              },
            },
          },
        },
      });

      const suggestions = suggestResponse.body.suggest?.simple_phrase?.[0]?.options || [];
      return suggestions.map((s: any) => s.text);
    } catch (error) {
      logger.error({ error, query }, 'Failed to generate suggestions');
      return [];
    }
  }

  /**
   * Generate cache key
   */
  private getCacheKey(request: SearchPostsRequest): string {
    const key = JSON.stringify({
      query: request.query,
      filters: request.filters,
      sort: request.sort,
      cursor: request.cursor,
    });
    return `search:posts:${Buffer.from(key).toString('base64')}`;
  }

  /**
   * Generate cursor for pagination
   */
  private generateCursor(result: SearchResult): string {
    // Encode sort values for search_after
    const sortValues = [result.score, result.id];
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
