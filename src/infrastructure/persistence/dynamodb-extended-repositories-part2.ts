/**
 * DynamoDB Repository Implementations - Part 2
 * Remaining extended entity repositories
 */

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

import { config } from '@config/index.js';
import type {
  WatchHistoryEntry,
  BillingEvent,
  AbuseReport,
  RecommendationSnapshot,
  APIKey,
  Device,
  ModerationFlag,
  ContentTombstone,
} from '@domain/entities/extended.js';
import type {
  WatchHistoryRepository,
  BillingEventRepository,
  AbuseReportRepository,
  RecommendationSnapshotRepository,
  APIKeyRepository,
  DeviceRepository,
  ModerationFlagRepository,
  ContentTombstoneRepository,
} from '@domain/repositories/index.js';
import { logger } from '@observability/logger.js';
import { Money } from '@domain/value-objects/index.js';

/**
 * Watch History Repository - DynamoDB Adapter
 * PK: USER#<userId>, SK: WATCH#<videoId>#<timestamp>
 * GSI1: VIDEO#<videoId>, SK: USER#<userId> (for video analytics)
 */
export class DynamoDBWatchHistoryRepository implements WatchHistoryRepository {
  private readonly client: DynamoDBClient;
  private readonly tableName: string;

  constructor() {
    this.client = new DynamoDBClient({ region: config.region });
    this.tableName = config.dynamodb.tableMain;
  }

  async findByUserId(userId: string, cursor?: string, limit = 50): Promise<WatchHistoryEntry[]> {
    try {
      const params: Record<string, unknown> = {
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: marshall({
          ':pk': `USER#${userId}`,
          ':sk': 'WATCH#',
        }),
        Limit: limit,
        ScanIndexForward: false, // Most recent first
      };

      if (cursor) {
        params['ExclusiveStartKey'] = JSON.parse(Buffer.from(cursor, 'base64').toString());
      }

      const result = await this.client.send(new QueryCommand(params));

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToWatchHistory(unmarshall(item)));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to find watch history by user');
      throw error;
    }
  }

  async findByVideoId(videoId: string, limit = 100): Promise<WatchHistoryEntry[]> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI1',
          KeyConditionExpression: 'GSI1PK = :videoKey',
          ExpressionAttributeValues: marshall({
            ':videoKey': `VIDEO#${videoId}`,
          }),
          Limit: limit,
        }),
      );

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToWatchHistory(unmarshall(item)));
    } catch (error) {
      logger.error({ error, videoId }, 'Failed to find watch history by video');
      throw error;
    }
  }

  async findEntry(userId: string, videoId: string): Promise<WatchHistoryEntry | null> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          ExpressionAttributeValues: marshall({
            ':pk': `USER#${userId}`,
            ':sk': `WATCH#${videoId}#`,
          }),
          Limit: 1,
          ScanIndexForward: false, // Latest entry
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToWatchHistory(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, userId, videoId }, 'Failed to find watch history entry');
      throw error;
    }
  }

  async recordWatch(entry: WatchHistoryEntry): Promise<void> {
    try {
      const ttl = Math.floor(Date.now() / 1000) + (90 * 24 * 3600); // 90 days retention

      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall({
            PK: `USER#${entry.userId}`,
            SK: `WATCH#${entry.videoId}#${entry.watchedAt.toISOString()}`,
            EntityType: 'WATCH_HISTORY',
            GSI1PK: `VIDEO#${entry.videoId}`,
            GSI1SK: `USER#${entry.userId}`,
            ...entry,
            watchedAt: entry.watchedAt.toISOString(),
            ttl,
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, entry }, 'Failed to record watch');
      throw error;
    }
  }

  async updateProgress(userId: string, videoId: string, lastPosition: number): Promise<void> {
    const entry = await this.findEntry(userId, videoId);
    if (!entry) return;

    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${userId}`,
            SK: `WATCH#${videoId}#${entry.watchedAt.toISOString()}`,
          }),
          UpdateExpression: 'SET lastPosition = :pos',
          ExpressionAttributeValues: marshall({
            ':pos': lastPosition,
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, userId, videoId }, 'Failed to update watch progress');
      throw error;
    }
  }

  async getCompletedVideos(userId: string, limit = 100): Promise<string[]> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          FilterExpression: 'completed = :completed',
          ExpressionAttributeValues: marshall({
            ':pk': `USER#${userId}`,
            ':sk': 'WATCH#',
            ':completed': true,
          }),
          Limit: limit,
          ScanIndexForward: false,
        }),
      );

      if (!result.Items) return [];

      return result.Items.map(item => {
        const entry = this.itemToWatchHistory(unmarshall(item));
        return entry.videoId;
      });
    } catch (error) {
      logger.error({ error, userId }, 'Failed to get completed videos');
      throw error;
    }
  }

  async delete(userId: string, videoId: string): Promise<void> {
    const entry = await this.findEntry(userId, videoId);
    if (!entry) return;

    try {
      await this.client.send(
        new DeleteItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `USER#${userId}`,
            SK: `WATCH#${videoId}#${entry.watchedAt.toISOString()}`,
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, userId, videoId }, 'Failed to delete watch history');
      throw error;
    }
  }

  async clearHistory(userId: string): Promise<void> {
    try {
      const entries = await this.findByUserId(userId, undefined, 1000);
      
      if (entries.length === 0) return;

      const deleteRequests = entries.map(entry => ({
        DeleteRequest: {
          Key: marshall({
            PK: `USER#${userId}`,
            SK: `WATCH#${entry.videoId}#${entry.watchedAt.toISOString()}`,
          }),
        },
      }));

      // Batch delete in chunks of 25
      for (let i = 0; i < deleteRequests.length; i += 25) {
        const batch = deleteRequests.slice(i, i + 25);
        await this.client.send(
          new BatchWriteItemCommand({
            RequestItems: {
              [this.tableName]: batch,
            },
          }),
        );
      }
    } catch (error) {
      logger.error({ error, userId }, 'Failed to clear watch history');
      throw error;
    }
  }

  private itemToWatchHistory(item: Record<string, unknown>): WatchHistoryEntry {
    return {
      id: item['id'] as string,
      userId: item['userId'] as string,
      videoId: item['videoId'] as string,
      duration: item['duration'] as number,
      lastPosition: item['lastPosition'] as number,
      completed: item['completed'] as boolean,
      watchedAt: new Date(item['watchedAt'] as string),
    };
  }
}

/**
 * Billing Event Repository - DynamoDB Adapter
 * PK: USER#<userId>, SK: BILLING#<type>#<timestamp>#<id>
 * GSI1: BILLING#<externalId>, SK: USER#<userId> (for Stripe lookups)
 */
export class DynamoDBBillingEventRepository implements BillingEventRepository {
  private readonly client: DynamoDBClient;
  private readonly tableName: string;

  constructor() {
    this.client = new DynamoDBClient({ region: config.region });
    this.tableName = config.dynamodb.tableMain;
  }

  async findById(id: string): Promise<BillingEvent | null> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI3',
          KeyConditionExpression: 'GSI3PK = :id',
          ExpressionAttributeValues: marshall({
            ':id': `BILLING#${id}`,
          }),
          Limit: 1,
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToBillingEvent(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, id }, 'Failed to find billing event');
      throw error;
    }
  }

  async findByUserId(userId: string, cursor?: string, limit = 50): Promise<BillingEvent[]> {
    try {
      const params: Record<string, unknown> = {
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: marshall({
          ':pk': `USER#${userId}`,
          ':sk': 'BILLING#',
        }),
        Limit: limit,
        ScanIndexForward: false,
      };

      if (cursor) {
        params['ExclusiveStartKey'] = JSON.parse(Buffer.from(cursor, 'base64').toString());
      }

      const result = await this.client.send(new QueryCommand(params));

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToBillingEvent(unmarshall(item)));
    } catch (error) {
      logger.error({ error, userId }, 'Failed to find billing events by user');
      throw error;
    }
  }

  async findByType(userId: string, type: BillingEvent['type']): Promise<BillingEvent[]> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          ExpressionAttributeValues: marshall({
            ':pk': `USER#${userId}`,
            ':sk': `BILLING#${type}#`,
          }),
          ScanIndexForward: false,
        }),
      );

      if (!result.Items) return [];

      return result.Items.map(item => this.itemToBillingEvent(unmarshall(item)));
    } catch (error) {
      logger.error({ error, userId, type }, 'Failed to find billing events by type');
      throw error;
    }
  }

  async findByExternalId(externalId: string): Promise<BillingEvent | null> {
    try {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI1',
          KeyConditionExpression: 'GSI1PK = :externalId',
          ExpressionAttributeValues: marshall({
            ':externalId': `BILLING#${externalId}`,
          }),
          Limit: 1,
        }),
      );

      if (!result.Items || result.Items.length === 0) return null;

      return this.itemToBillingEvent(unmarshall(result.Items[0]!));
    } catch (error) {
      logger.error({ error, externalId }, 'Failed to find billing event by external ID');
      throw error;
    }
  }

  async create(event: BillingEvent): Promise<void> {
    try {
      const item: Record<string, unknown> = {
        PK: `USER#${event.userId}`,
        SK: `BILLING#${event.type}#${event.createdAt.toISOString()}#${event.id}`,
        EntityType: 'BILLING_EVENT',
        GSI3PK: `BILLING#${event.id}`,
        GSI3SK: event.createdAt.toISOString(),
        id: event.id,
        userId: event.userId,
        type: event.type,
        amount: {
          minorUnits: event.amount.minorUnits,
          currency: event.amount.currency,
        },
        description: event.description,
        metadata: event.metadata,
        createdAt: event.createdAt.toISOString(),
      };

      if (event.externalId) {
        item['externalId'] = event.externalId;
        item['GSI1PK'] = `BILLING#${event.externalId}`;
        item['GSI1SK'] = `USER#${event.userId}`;
      }

      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall(item),
        }),
      );
    } catch (error) {
      logger.error({ error, eventId: event.id }, 'Failed to create billing event');
      throw error;
    }
  }

  async getRevenueTotal(userId: string): Promise<number> {
    try {
      const events = await this.findByType(userId, 'PAYMENT_SUCCESS');
      
      return events.reduce((total, event) => {
        // Convert to base currency units (e.g., dollars from cents)
        return total + (event.amount.minorUnits / 100);
      }, 0);
    } catch (error) {
      logger.error({ error, userId }, 'Failed to calculate revenue total');
      throw error;
    }
  }

  private itemToBillingEvent(item: Record<string, unknown>): BillingEvent {
    const amountData = item['amount'] as Record<string, unknown>;
    return {
      id: item['id'] as string,
      userId: item['userId'] as string,
      type: item['type'] as BillingEvent['type'],
      amount: new Money(
        amountData['minorUnits'] as number,
        amountData['currency'] as string
      ),
      description: item['description'] as string,
      metadata: item['metadata'] as Record<string, unknown>,
      externalId: item['externalId'] as string | undefined,
      createdAt: new Date(item['createdAt'] as string),
    };
  }
}

/**
 * Content Tombstone Repository - DynamoDB Adapter
 * PK: TOMBSTONE#<contentId>, SK: METADATA
 * GSI1: EntityType, SK: expiresAt (for cleanup jobs)
 */
export class DynamoDBContentTombstoneRepository implements ContentTombstoneRepository {
  private readonly client: DynamoDBClient;
  private readonly tableName: string;

  constructor() {
    this.client = new DynamoDBClient({ region: config.region });
    this.tableName = config.dynamodb.tableMain;
  }

  async findByContentId(contentId: string): Promise<ContentTombstone | null> {
    try {
      const result = await this.client.send(
        new GetItemCommand({
          TableName: this.tableName,
          Key: marshall({
            PK: `TOMBSTONE#${contentId}`,
            SK: 'METADATA',
          }),
        }),
      );

      if (!result.Item) return null;

      return this.itemToTombstone(unmarshall(result.Item));
    } catch (error) {
      logger.error({ error, contentId }, 'Failed to find tombstone');
      throw error;
    }
  }

  async exists(contentId: string): Promise<boolean> {
    const tombstone = await this.findByContentId(contentId);
    return tombstone !== null;
  }

  async create(tombstone: ContentTombstone): Promise<void> {
    try {
      const ttl = Math.floor(tombstone.expiresAt.getTime() / 1000);

      await this.client.send(
        new PutItemCommand({
          TableName: this.tableName,
          Item: marshall({
            PK: `TOMBSTONE#${tombstone.contentId}`,
            SK: 'METADATA',
            EntityType: 'TOMBSTONE',
            GSI1PK: 'TOMBSTONE',
            GSI1SK: tombstone.expiresAt.toISOString(),
            ...tombstone,
            deletedAt: tombstone.deletedAt.toISOString(),
            expiresAt: tombstone.expiresAt.toISOString(),
            ttl,
          }),
        }),
      );
    } catch (error) {
      logger.error({ error, contentId: tombstone.contentId }, 'Failed to create tombstone');
      throw error;
    }
  }

  async cleanupExpired(): Promise<number> {
    // TTL handles automatic deletion
    logger.info('Tombstone cleanup handled by DynamoDB TTL');
    return 0;
  }

  private itemToTombstone(item: Record<string, unknown>): ContentTombstone {
    return {
      contentId: item['contentId'] as string,
      contentType: item['contentType'] as ContentTombstone['contentType'],
      reason: item['reason'] as ContentTombstone['reason'],
      deletedBy: item['deletedBy'] as string | undefined,
      deletedAt: new Date(item['deletedAt'] as string),
      expiresAt: new Date(item['expiresAt'] as string),
    };
  }
}

// Export repositories
export {
  DynamoDBWatchHistoryRepository,
  DynamoDBBillingEventRepository,
  DynamoDBContentTombstoneRepository,
};
