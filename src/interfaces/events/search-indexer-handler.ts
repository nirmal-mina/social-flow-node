import type { DynamoDBStreamEvent, DynamoDBStreamHandler } from 'aws-lambda';
import { Client } from '@opensearch-project/opensearch';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { AttributeValue } from '@aws-sdk/client-dynamodb';

import { logger } from '@observability/logger.js';
import { metricsService } from '@observability/metrics.js';

const client = new Client({
  node: process.env['OPENSEARCH_ENDPOINT'],
  region: process.env['OPENSEARCH_REGION'],
});

/**
 * Lambda handler for indexing DynamoDB Stream events to OpenSearch
 * Processes INSERT and MODIFY events for posts, users, and comments
 */
export const handler: DynamoDBStreamHandler = async (event: DynamoDBStreamEvent) => {
  logger.info({ recordCount: event.Records.length }, 'Processing DynamoDB stream events');

  const operations: Promise<unknown>[] = [];

  for (const record of event.Records) {
    try {
      if (!record.dynamodb?.NewImage) continue;

      const item = unmarshall(record.dynamodb.NewImage as Record<string, AttributeValue>);
      const pk = item['PK'] as string;
      const sk = item['SK'] as string;

      // Route to appropriate indexer based on entity type
      if (pk.startsWith('POST#') && sk === 'METADATA') {
        operations.push(indexPost(item));
      } else if (pk.startsWith('USER#') && sk === 'PROFILE') {
        operations.push(indexUser(item));
      }
    } catch (error) {
      logger.error({ error, record }, 'Failed to process stream record');
      await metricsService.recordError('SearchIndexer', 'ProcessRecord');
    }
  }

  // Execute all indexing operations in parallel
  const results = await Promise.allSettled(operations);

  const successCount = results.filter((r) => r.status === 'fulfilled').length;
  const failureCount = results.filter((r) => r.status === 'rejected').length;

  logger.info({ successCount, failureCount }, 'Indexing batch complete');
  await metricsService.putMetric('SearchIndexer.Success', successCount, 'Count');
  await metricsService.putMetric('SearchIndexer.Failure', failureCount, 'Count');
};

/**
 * Index a post document
 */
async function indexPost(item: Record<string, unknown>): Promise<void> {
  const postId = (item['id'] as string) || (item['PK'] as string).replace('POST#', '');

  const document = {
    id: postId,
    authorId: item['authorId'],
    text: item['text'],
    hashtags: item['hashtags'] || [],
    mentions: item['mentions'] || [],
    hasVideo: (item['media'] as unknown[])?.some((m: unknown) => (m as { type: string }).type === 'VIDEO'),
    hasImage: (item['media'] as unknown[])?.some((m: unknown) => (m as { type: string }).type === 'IMAGE'),
    likeCount: item['likeCount'] || 0,
    commentCount: item['commentCount'] || 0,
    viewCount: item['viewCount'] || 0,
    createdAt: item['createdAt'],
    moderationStatus: item['moderationStatus'],
    visibility: item['visibility'],
  };

  await client.index({
    index: 'posts',
    id: postId,
    body: document,
    refresh: false, // Async refresh for performance
  });

  logger.debug({ postId }, 'Indexed post');
}

/**
 * Index a user document
 */
async function indexUser(item: Record<string, unknown>): Promise<void> {
  const userId = (item['id'] as string) || (item['PK'] as string).replace('USER#', '');

  const document = {
    id: userId,
    handle: item['handle'],
    displayName: item['displayName'],
    bio: item['bio'] || '',
    isVerified: item['isVerified'] || false,
    followersCount: item['followersCount'] || 0,
    createdAt: item['createdAt'],
  };

  await client.index({
    index: 'users',
    id: userId,
    body: document,
    refresh: false,
  });

  logger.debug({ userId }, 'Indexed user');
}
