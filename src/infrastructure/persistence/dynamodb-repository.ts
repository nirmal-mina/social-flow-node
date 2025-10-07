import {
  DynamoDBClient,
  PutItemCommand,
  GetItemCommand,
  UpdateItemCommand,
  DeleteItemCommand,
  QueryCommand,
  BatchWriteItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { AttributeValue } from '@aws-sdk/client-dynamodb';

import { config } from '@config/index.js';
import type { Post, User, Comment, Reaction, TimelineEntry } from '@domain/entities/index.js';
import type {
  PostRepository,
  UserRepository,
  CommentRepository,
  ReactionRepository,
  TimelineRepository,
  FollowRepository,
} from '@domain/repositories/index.js';
import { logger } from '@observability/logger.js';
import { metricsService } from '@observability/metrics.js';
import { trace } from '@observability/tracing.js';
import { nanoid } from 'nanoid';

/**
 * Single-table DynamoDB design for Social Flow
 * 
 * PK/SK Patterns:
 * - USER#<userId> / PROFILE
 * - USER#<userId> / FOLLOWING#<targetUserId>
 * - USER#<userId> / FOLLOWER#<sourceUserId>
 * - POST#<postId> / METADATA
 * - POST#<postId> / COMMENT#<commentId>
 * - POST#<postId> / REACTION#<userId>
 * - TIMELINE#<userId> / POSTREF#<postId>#<timestamp>
 * - HASHTAG#<tag> / POSTREF#<postId>#<timestamp>
 * 
 * GSI1: EntityType-CreatedAt (global feeds)
 * GSI2: Hashtag-CreatedAt (hashtag queries)
 * GSI3: UserId-CreatedAt (user post listings)
 */

export class DynamoDBPostRepository implements PostRepository {
  private readonly client: DynamoDBClient;
  private readonly tableName: string;

  constructor() {
    this.client = new DynamoDBClient({ region: config.region });
    this.tableName = config.dynamodb.tableMain;
  }

  @trace('DynamoDB.GetPost')
  async findById(id: string): Promise<Post | null> {
    const start = Date.now();
    try {
      const result = await this.client.send(
        new GetItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `POST#${id}`,
            SK: 'METADATA',
          }),
        }),
      );

      await metricsService.recordDynamoDBOperation(this.tableName, 'GetItem', true);

      if (!result.Item) return null;

      const item = unmarshall(result.Item);
      return this.itemToPost(item);
    } catch (error) {
      logger.error({ error, postId: id }, 'Failed to get post');
      await metricsService.recordDynamoDBOperation(this.tableName, 'GetItem', false);
      throw error;
    } finally {
      await metricsService.recordLatency('DynamoDB.GetPost', Date.now() - start);
    }
  }

  @trace('DynamoDB.CreatePost')
  async create(postData: Omit<Post, 'id' | 'createdAt' | 'updatedAt'>): Promise<Post> {
    const id = nanoid();
    const now = new Date();
    const post: Post = {
      ...postData,
      id,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const item = {
        PK: `POST#${id}`,
        SK: 'METADATA',
        EntityType: 'POST',
        GSI1PK: 'POST',
        GSI1SK: now.toISOString(),
        GSI3PK: `USER#${post.authorId}`,
        GSI3SK: now.toISOString(),
        ...post,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall(item),
        }),
      );

      // Index hashtags
      if (post.hashtags.length > 0) {
        await this.indexHashtags(id, post.hashtags, now);
      }

      await metricsService.recordDynamoDBOperation(this.tableName, 'PutItem', true);
      return post;
    } catch (error) {
      logger.error({ error, post }, 'Failed to create post');
      await metricsService.recordDynamoDBOperation(this.tableName, 'PutItem', false);
      throw error;
    }
  }

  @trace('DynamoDB.UpdatePost')
  async update(id: string, data: Partial<Post>): Promise<Post> {
    const now = new Date();
    const updateExpression: string[] = [];
    const expressionAttributeValues: Record<string, AttributeValue> = {};
    const expressionAttributeNames: Record<string, string> = {};

    let index = 0;
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        const attrName = `#attr${index}`;
        const attrValue = `:val${index}`;
        updateExpression.push(`${attrName} = ${attrValue}`);
        expressionAttributeNames[attrName] = key;
        expressionAttributeValues[attrValue] = marshall(value).M ?? marshall(value);
        index++;
      }
    }

    updateExpression.push('#updatedAt = :updatedAt');
    expressionAttributeNames['#updatedAt'] = 'updatedAt';
    expressionAttributeValues[':updatedAt'] = marshall(now.toISOString());

    try {
      const result = await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({ PK: `POST#${id}`, SK: 'METADATA' }),
          UpdateExpression: `SET ${updateExpression.join(', ')}`,
          ExpressionAttributeNames: expressionAttributeNames,
          ExpressionAttributeValues: expressionAttributeValues,
          ReturnValues: 'ALL_NEW',
        }),
      );

      await metricsService.recordDynamoDBOperation(this.tableName, 'UpdateItem', true);

      if (!result.Attributes) {
        throw new Error('Post not found');
      }

      return this.itemToPost(unmarshall(result.Attributes));
    } catch (error) {
      logger.error({ error, postId: id }, 'Failed to update post');
      await metricsService.recordDynamoDBOperation(this.tableName, 'UpdateItem', false);
      throw error;
    }
  }

  @trace('DynamoDB.DeletePost')
  async delete(id: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteItemCommand({
          TableName: this.tableName,
          Key: marshall({ PK: `POST#${id}`, SK: 'METADATA' }),
        }),
      );

      await metricsService.recordDynamoDBOperation(this.tableName, 'DeleteItem', true);
    } catch (error) {
      logger.error({ error, postId: id }, 'Failed to delete post');
      await metricsService.recordDynamoDBOperation(this.tableName, 'DeleteItem', false);
      throw error;
    }
  }

  @trace('DynamoDB.FindPostsByAuthor')
  async findByAuthor(authorId: string, cursor?: string, limit = 20): Promise<Post[]> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: config.dynamodb.gsi3Name,
          KeyConditionExpression: 'GSI3PK = :pk',
          ExpressionAttributeValues: marshall({
            ':pk': `USER#${authorId}`,
          }),
          Limit: limit,
          ScanIndexForward: false, // Newest first
          ...(cursor && { ExclusiveStartKey: JSON.parse(Buffer.from(cursor, 'base64').toString()) }),
        }),
      );

      await metricsService.recordDynamoDBOperation(this.tableName, 'Query', true);

      if (!result.Items) return [];

      return result.Items.map((item) => this.itemToPost(unmarshall(item)));
    } catch (error) {
      logger.error({ error, authorId }, 'Failed to find posts by author');
      await metricsService.recordDynamoDBOperation(this.tableName, 'Query', false);
      throw error;
    }
  }

  async incrementLikeCount(id: string, delta: number): Promise<void> {
    await this.incrementCounter(id, 'likeCount', delta);
  }

  async incrementCommentCount(id: string, delta: number): Promise<void> {
    await this.incrementCounter(id, 'commentCount', delta);
  }

  async incrementViewCount(id: string, delta: number): Promise<void> {
    await this.incrementCounter(id, 'viewCount', delta);
  }

  async incrementShareCount(id: string, delta: number): Promise<void> {
    await this.incrementCounter(id, 'shareCount', delta);
  }

  async updateModerationStatus(id: string, status: string): Promise<void> {
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({ PK: `POST#${id}`, SK: 'METADATA' }),
          UpdateExpression: 'SET moderationStatus = :status, updatedAt = :updatedAt',
          ExpressionAttributeValues: marshall({
            ':status': status,
            ':updatedAt': new Date().toISOString(),
          }),
        }),
      );

      await metricsService.recordDynamoDBOperation(this.tableName, 'UpdateItem', true);
    } catch (error) {
      logger.error({ error, postId: id, status }, 'Failed to update moderation status');
      throw error;
    }
  }

  private async incrementCounter(postId: string, counterName: string, delta: number): Promise<void> {
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({ PK: `POST#${postId}`, SK: 'METADATA' }),
          UpdateExpression: `ADD ${counterName} :delta`,
          ExpressionAttributeValues: marshall({ ':delta': delta }),
        }),
      );

      await metricsService.recordDynamoDBOperation(this.tableName, 'UpdateItem', true);
    } catch (error) {
      logger.error({ error, postId, counterName, delta }, 'Failed to increment counter');
      throw error;
    }
  }

  private async indexHashtags(postId: string, hashtags: string[], createdAt: Date): Promise<void> {
    const writeRequests = hashtags.map((tag) => ({
      PutRequest: {
        Item: marshall({
          PK: `HASHTAG#${tag.toLowerCase()}`,
          SK: `POSTREF#${postId}#${createdAt.getTime()}`,
          GSI2PK: `HASHTAG#${tag.toLowerCase()}`,
          GSI2SK: createdAt.toISOString(),
          postId,
          createdAt: createdAt.toISOString(),
        }),
      },
    }));

    // Batch write in chunks of 25 (DynamoDB limit)
    for (let i = 0; i < writeRequests.length; i += 25) {
      const batch = writeRequests.slice(i, i + 25);
      await this.client.send(
        new BatchWriteItemCommand({
          RequestItems: {
            [this.tableName]: batch,
          },
        }),
      );
    }
  }

  private itemToPost(item: Record<string, unknown>): Post {
    return {
      id: (item['id'] as string) || (item['PK'] as string).replace('POST#', ''),
      authorId: item['authorId'] as string,
      text: item['text'] as string,
      media: (item['media'] as Post['media']) || [],
      hashtags: (item['hashtags'] as string[]) || [],
      mentions: (item['mentions'] as string[]) || [],
      likeCount: (item['likeCount'] as number) || 0,
      commentCount: (item['commentCount'] as number) || 0,
      viewCount: (item['viewCount'] as number) || 0,
      shareCount: (item['shareCount'] as number) || 0,
      visibility: (item['visibility'] as Post['visibility']) || 'PUBLIC',
      moderationStatus: (item['moderationStatus'] as Post['moderationStatus']) || 'PENDING',
      createdAt: new Date(item['createdAt'] as string),
      updatedAt: new Date(item['updatedAt'] as string),
    };
  }
}

// Export other repository implementations
export { DynamoDBPostRepository as PostRepositoryImpl };

// User, Comment, Reaction, Timeline, and Follow repositories would follow similar patterns
// For brevity, the pattern is established above with PostRepository
