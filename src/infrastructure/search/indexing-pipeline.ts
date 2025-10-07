/**
 * OpenSearch Indexing Pipeline
 * Indexes entities to OpenSearch for fast search
 */

import { Client } from '@opensearch-project/opensearch';
import { DynamoDBStreamEvent, DynamoDBRecord } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { logger } from '@observability/logger.js';

export interface IndexingConfig {
  postsIndex: string;
  usersIndex: string;
  batchSize: number;
  retryAttempts: number;
}

/**
 * OpenSearch Indexing Pipeline
 * Lambda handler for DynamoDB Streams
 */
export class IndexingPipeline {
  private readonly config: IndexingConfig = {
    postsIndex: 'posts',
    usersIndex: 'users',
    batchSize: 100,
    retryAttempts: 3,
  };

  constructor(private readonly opensearch: Client) {}

  /**
   * Process DynamoDB Stream events
   */
  async processStreamEvent(event: DynamoDBStreamEvent): Promise<void> {
    logger.info({ recordCount: event.Records.length }, 'Processing DynamoDB stream event');

    const operations: any[] = [];

    for (const record of event.Records) {
      try {
        const operation = await this.processRecord(record);
        if (operation) {
          operations.push(operation);
        }
      } catch (error) {
        logger.error({ error, record }, 'Failed to process record');
      }
    }

    if (operations.length === 0) {
      logger.info('No operations to execute');
      return;
    }

    // Bulk index to OpenSearch
    await this.bulkIndex(operations);
  }

  /**
   * Process single DynamoDB record
   */
  private async processRecord(record: DynamoDBRecord): Promise<any> {
    const eventName = record.eventName;
    const tableName = record.eventSourceARN?.split('/')[1];

    if (!tableName) {
      logger.warn({ record }, 'Unable to determine table name');
      return null;
    }

    // Determine entity type
    let index: string;
    let document: any;

    if (tableName.includes('Posts')) {
      index = this.config.postsIndex;
      
      if (eventName === 'REMOVE') {
        // Delete from index
        const keys = record.dynamodb?.Keys;
        if (!keys) return null;
        
        const unmarshalled = unmarshall(keys as any);
        return {
          delete: {
            _index: index,
            _id: unmarshalled.id,
          },
        };
      }

      // Insert or update
      const image = record.dynamodb?.NewImage;
      if (!image) return null;

      const post = unmarshall(image as any);
      document = this.transformPostForIndexing(post);

      return [
        {
          index: {
            _index: index,
            _id: post.id,
          },
        },
        document,
      ];
    } else if (tableName.includes('Users')) {
      index = this.config.usersIndex;

      if (eventName === 'REMOVE') {
        const keys = record.dynamodb?.Keys;
        if (!keys) return null;
        
        const unmarshalled = unmarshall(keys as any);
        return {
          delete: {
            _index: index,
            _id: unmarshalled.id,
          },
        };
      }

      const image = record.dynamodb?.NewImage;
      if (!image) return null;

      const user = unmarshall(image as any);
      document = this.transformUserForIndexing(user);

      return [
        {
          index: {
            _index: index,
            _id: user.id,
          },
        },
        document,
      ];
    }

    return null;
  }

  /**
   * Transform post for OpenSearch indexing
   */
  private transformPostForIndexing(post: any): any {
    return {
      id: post.id,
      userId: post.userId,
      title: post.title || '',
      body: post.body || '',
      type: post.type || 'text',
      category: post.category,
      tags: post.tags || [],
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      metrics: {
        likes: post.metrics?.likes || 0,
        shares: post.metrics?.shares || 0,
        comments: post.metrics?.comments || 0,
        views: post.metrics?.views || 0,
        bookmarks: post.metrics?.bookmarks || 0,
        totalEngagement: (
          (post.metrics?.likes || 0) * 1 +
          (post.metrics?.shares || 0) * 3 +
          (post.metrics?.comments || 0) * 5 +
          (post.metrics?.views || 0) * 0.01 +
          (post.metrics?.bookmarks || 0) * 2
        ),
      },
      author: {
        id: post.author?.id,
        handle: post.author?.handle,
        displayName: post.author?.displayName,
        verified: post.author?.verified || false,
      },
      location: post.location ? {
        lat: post.location.latitude,
        lon: post.location.longitude,
      } : undefined,
    };
  }

  /**
   * Transform user for OpenSearch indexing
   */
  private transformUserForIndexing(user: any): any {
    return {
      id: user.id,
      handle: user.handle,
      displayName: user.displayName,
      bio: user.bio || '',
      verified: user.verified || false,
      followerCount: user.followerCount || 0,
      followingCount: user.followingCount || 0,
      avatar: user.avatar,
      createdAt: user.createdAt,
      location: user.location ? {
        lat: user.location.latitude,
        lon: user.location.longitude,
      } : undefined,
    };
  }

  /**
   * Bulk index operations to OpenSearch
   */
  private async bulkIndex(operations: any[]): Promise<void> {
    // Flatten operations (some are arrays, some are objects)
    const flatOperations = operations.flat();

    logger.info({ operationCount: flatOperations.length }, 'Bulk indexing to OpenSearch');

    try {
      const response = await this.opensearch.bulk({
        body: flatOperations,
        refresh: false, // Don't wait for refresh
      });

      if (response.body.errors) {
        // Log errors
        const errors = response.body.items
          .filter((item: any) => item.index?.error || item.delete?.error)
          .map((item: any) => item.index?.error || item.delete?.error);

        logger.error({ errors }, 'Bulk indexing had errors');
      } else {
        logger.info({ 
          indexed: response.body.items.length,
          took: response.body.took,
        }, 'Bulk indexing completed successfully');
      }
    } catch (error) {
      logger.error({ error }, 'Bulk indexing failed');
      throw error;
    }
  }

  /**
   * Initialize OpenSearch indices with mappings
   */
  async initializeIndices(): Promise<void> {
    logger.info('Initializing OpenSearch indices');

    // Create posts index
    await this.createPostsIndex();

    // Create users index
    await this.createUsersIndex();

    logger.info('OpenSearch indices initialized');
  }

  /**
   * Create posts index with mappings
   */
  private async createPostsIndex(): Promise<void> {
    const exists = await this.opensearch.indices.exists({
      index: this.config.postsIndex,
    });

    if (exists.body) {
      logger.info({ index: this.config.postsIndex }, 'Index already exists');
      return;
    }

    await this.opensearch.indices.create({
      index: this.config.postsIndex,
      body: {
        settings: {
          number_of_shards: 3,
          number_of_replicas: 1,
          analysis: {
            analyzer: {
              standard_lowercase: {
                type: 'custom',
                tokenizer: 'standard',
                filter: ['lowercase', 'stop', 'snowball'],
              },
            },
          },
        },
        mappings: {
          properties: {
            id: { type: 'keyword' },
            userId: { type: 'keyword' },
            title: { 
              type: 'text',
              analyzer: 'standard_lowercase',
              fields: {
                keyword: { type: 'keyword' },
              },
            },
            body: { 
              type: 'text',
              analyzer: 'standard_lowercase',
            },
            type: { type: 'keyword' },
            category: { type: 'keyword' },
            tags: { 
              type: 'text',
              fields: {
                keyword: { type: 'keyword' },
              },
            },
            createdAt: { type: 'date' },
            updatedAt: { type: 'date' },
            metrics: {
              properties: {
                likes: { type: 'integer' },
                shares: { type: 'integer' },
                comments: { type: 'integer' },
                views: { type: 'integer' },
                bookmarks: { type: 'integer' },
                totalEngagement: { type: 'float' },
              },
            },
            author: {
              properties: {
                id: { type: 'keyword' },
                handle: { type: 'keyword' },
                displayName: { type: 'text' },
                verified: { type: 'boolean' },
              },
            },
            location: { type: 'geo_point' },
          },
        },
      },
    });

    logger.info({ index: this.config.postsIndex }, 'Posts index created');
  }

  /**
   * Create users index with mappings
   */
  private async createUsersIndex(): Promise<void> {
    const exists = await this.opensearch.indices.exists({
      index: this.config.usersIndex,
    });

    if (exists.body) {
      logger.info({ index: this.config.usersIndex }, 'Index already exists');
      return;
    }

    await this.opensearch.indices.create({
      index: this.config.usersIndex,
      body: {
        settings: {
          number_of_shards: 2,
          number_of_replicas: 1,
          analysis: {
            analyzer: {
              edge_ngram_analyzer: {
                type: 'custom',
                tokenizer: 'edge_ngram_tokenizer',
                filter: ['lowercase'],
              },
            },
            tokenizer: {
              edge_ngram_tokenizer: {
                type: 'edge_ngram',
                min_gram: 2,
                max_gram: 10,
                token_chars: ['letter', 'digit'],
              },
            },
          },
        },
        mappings: {
          properties: {
            id: { type: 'keyword' },
            handle: { 
              type: 'text',
              fields: {
                keyword: { type: 'keyword' },
              },
            },
            displayName: { 
              type: 'text',
              fields: {
                keyword: { type: 'keyword' },
                edge_ngram: {
                  type: 'text',
                  analyzer: 'edge_ngram_analyzer',
                },
              },
            },
            bio: { type: 'text' },
            verified: { type: 'boolean' },
            followerCount: { type: 'integer' },
            followingCount: { type: 'integer' },
            avatar: { type: 'keyword' },
            createdAt: { type: 'date' },
            location: { type: 'geo_point' },
          },
        },
      },
    });

    logger.info({ index: this.config.usersIndex }, 'Users index created');
  }
}

/**
 * Lambda handler for DynamoDB Streams
 */
export async function handler(event: DynamoDBStreamEvent): Promise<void> {
  const opensearch = new Client({
    node: process.env.OPENSEARCH_ENDPOINT,
    auth: {
      username: process.env.OPENSEARCH_USERNAME || '',
      password: process.env.OPENSEARCH_PASSWORD || '',
    },
  });

  const pipeline = new IndexingPipeline(opensearch);
  await pipeline.processStreamEvent(event);
}
