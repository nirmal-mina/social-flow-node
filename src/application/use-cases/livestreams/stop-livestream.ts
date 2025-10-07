/**
 * Stop Livestream Use Case
 * Gracefully shuts down MediaLive channel and archives to S3
 */

import {
  MediaLiveClient,
  StopChannelCommand,
  DeleteChannelCommand,
  DeleteInputCommand,
  DescribeChannelCommand,
} from '@aws-sdk/client-medialive';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { logger } from '@observability/logger.js';
import { NotFoundError, ValidationError } from '@utils/errors.js';
import type { LivestreamRepository } from '@domain/repositories/index.js';
import type { Livestream } from '@domain/entities/livestream.js';

export interface StopLivestreamParams {
  livestreamId: string;
  userId: string;
  createVod?: boolean; // Convert to Video on Demand
}

export interface StopLivestreamResult {
  livestreamId: string;
  status: 'stopped';
  duration: number; // seconds
  peakViewers: number;
  totalViews: number;
  vodVideoId?: string;
}

/**
 * Stop Livestream Use Case
 */
export class StopLivestreamUseCase {
  private readonly mediaLive: MediaLiveClient;
  private readonly eventBridge: EventBridgeClient;
  private readonly livestreamRepository: LivestreamRepository;
  private readonly eventBusName: string;

  constructor(
    livestreamRepository: LivestreamRepository,
    awsRegion: string,
    eventBusName: string,
  ) {
    this.livestreamRepository = livestreamRepository;
    this.eventBusName = eventBusName;

    this.mediaLive = new MediaLiveClient({ region: awsRegion });
    this.eventBridge = new EventBridgeClient({ region: awsRegion });
  }

  async execute(params: StopLivestreamParams): Promise<StopLivestreamResult> {
    const { livestreamId, userId, createVod = true } = params;

    // Get livestream entity
    const livestream = await this.livestreamRepository.findById(livestreamId);
    if (!livestream) {
      throw new NotFoundError('Livestream not found', 'Livestream', livestreamId);
    }

    // Verify ownership
    if (livestream.streamerId !== userId) {
      throw new ValidationError('User does not own this livestream');
    }

    // Verify livestream is active
    if (livestream.status === 'ended') {
      throw new ValidationError('Livestream is already ended');
    }

    try {
      // 1. Stop MediaLive Channel
      await this.stopMediaLiveChannel(livestream.channelArn || '');

      // 2. Wait for channel to stop (polling)
      await this.waitForChannelStop(livestream.channelArn || '');

      // 3. Calculate duration
      const duration = livestream.startedAt
        ? Math.floor((Date.now() - livestream.startedAt.getTime()) / 1000)
        : 0;

      // 4. Update livestream entity
      const updatedLivestream: Partial<Livestream> = {
        ...livestream,
        status: 'ended',
        endedAt: new Date(),
        duration,
        updatedAt: new Date(),
      };

      await this.livestreamRepository.update(livestreamId, updatedLivestream);

      // 5. Dispatch livestream.ended event
      await this.dispatchLivestreamEndedEvent({
        livestreamId,
        userId,
        duration,
        peakViewers: livestream.peakViewerCount,
        totalViews: livestream.totalViews || 0,
        createVod,
      });

      // 6. Cleanup MediaLive resources (async)
      this.cleanupMediaLiveResources(
        livestream.channelArn || '',
        livestream.inputId || '',
      ).catch(error => {
        logger.error({ error, livestreamId }, 'Failed to cleanup MediaLive resources');
      });

      logger.info({ livestreamId, duration }, 'Livestream stopped successfully');

      return {
        livestreamId,
        status: 'stopped',
        duration,
        peakViewers: livestream.peakViewerCount,
        totalViews: livestream.totalViews || 0,
      };
    } catch (error) {
      logger.error({ error, livestreamId }, 'Failed to stop livestream');
      throw error;
    }
  }

  /**
   * Stop MediaLive Channel
   */
  private async stopMediaLiveChannel(channelArn: string): Promise<void> {
    const channelId = this.extractChannelId(channelArn);

    await this.mediaLive.send(
      new StopChannelCommand({
        ChannelId: channelId,
      }),
    );

    logger.info({ channelId }, 'MediaLive channel stop initiated');
  }

  /**
   * Wait for channel to fully stop
   */
  private async waitForChannelStop(
    channelArn: string,
    maxAttempts = 30,
    delayMs = 2000,
  ): Promise<void> {
    const channelId = this.extractChannelId(channelArn);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const response = await this.mediaLive.send(
        new DescribeChannelCommand({
          ChannelId: channelId,
        }),
      );

      const state = response.State;
      logger.debug({ channelId, state, attempt }, 'Checking channel state');

      if (state === 'IDLE') {
        logger.info({ channelId }, 'MediaLive channel stopped');
        return;
      }

      if (state === 'STOPPING') {
        // Still stopping, wait and retry
        await this.sleep(delayMs);
        continue;
      }

      // Unexpected state
      logger.warn({ channelId, state }, 'Unexpected channel state while stopping');
      await this.sleep(delayMs);
    }

    logger.error({ channelId }, 'Channel stop timeout - channel may still be running');
  }

  /**
   * Cleanup MediaLive resources
   */
  private async cleanupMediaLiveResources(channelArn: string, inputId: string): Promise<void> {
    const channelId = this.extractChannelId(channelArn);

    try {
      // Delete channel
      await this.mediaLive.send(
        new DeleteChannelCommand({
          ChannelId: channelId,
        }),
      );

      logger.info({ channelId }, 'MediaLive channel deleted');
    } catch (error) {
      logger.error({ error, channelId }, 'Failed to delete MediaLive channel');
    }

    try {
      // Delete input
      await this.mediaLive.send(
        new DeleteInputCommand({
          InputId: inputId,
        }),
      );

      logger.info({ inputId }, 'MediaLive input deleted');
    } catch (error) {
      logger.error({ error, inputId }, 'Failed to delete MediaLive input');
    }
  }

  /**
   * Dispatch livestream.ended event
   */
  private async dispatchLivestreamEndedEvent(data: {
    livestreamId: string;
    userId: string;
    duration: number;
    peakViewers: number;
    totalViews: number;
    createVod: boolean;
  }): Promise<void> {
    try {
      await this.eventBridge.send(
        new PutEventsCommand({
          Entries: [
            {
              Source: 'social-flow.livestreams',
              DetailType: 'livestream.ended',
              Detail: JSON.stringify(data),
              EventBusName: this.eventBusName,
            },
          ],
        }),
      );

      logger.info({ livestreamId: data.livestreamId }, 'livestream.ended event dispatched');
    } catch (error) {
      logger.error({ error, livestreamId: data.livestreamId }, 'Failed to dispatch event');
    }
  }

  /**
   * Extract channel ID from ARN
   */
  private extractChannelId(channelArn: string): string {
    // ARN format: arn:aws:medialive:region:account:channel:channelId
    const parts = channelArn.split(':');
    return parts[parts.length - 1];
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
