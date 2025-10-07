/**
 * Transcode Complete Handler
 * Lambda handler for MediaConvert job completion events
 */

import {
  CloudFrontClient,
  CreateInvalidationCommand,
} from '@aws-sdk/client-cloudfront';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { logger } from '@observability/logger.js';
import type { VideoRepository } from '@domain/repositories/index.js';
import type { Video } from '@domain/entities/video.js';

export interface MediaConvertJobCompleteEvent {
  version: string;
  id: string;
  'detail-type': string;
  source: string;
  account: string;
  time: string;
  region: string;
  resources: string[];
  detail: {
    status: 'COMPLETE' | 'ERROR' | 'CANCELED';
    jobId: string;
    outputGroupDetails: Array<{
      outputDetails: Array<{
        outputFilePaths: string[];
        videoDetails?: {
          widthInPx: number;
          heightInPx: number;
        };
      }>;
    }>;
    userMetadata: {
      videoId: string;
      userId: string;
    };
    errorMessage?: string;
  };
}

export interface VideoVariant {
  quality: string;
  width: number;
  height: number;
  url: string;
  bitrate: number;
}

/**
 * Transcode Complete Handler
 */
export class TranscodeCompleteHandler {
  private readonly videoRepository: VideoRepository;
  private readonly cloudfront: CloudFrontClient;
  private readonly eventBridge: EventBridgeClient;
  private readonly cloudfrontDistributionId: string;
  private readonly cloudfrontDomain: string;
  private readonly eventBusName: string;
  private readonly maxRetries = 3;

  constructor(
    videoRepository: VideoRepository,
    awsRegion: string,
    cloudfrontDistributionId: string,
    cloudfrontDomain: string,
    eventBusName: string,
  ) {
    this.videoRepository = videoRepository;
    this.cloudfrontDistributionId = cloudfrontDistributionId;
    this.cloudfrontDomain = cloudfrontDomain;
    this.eventBusName = eventBusName;

    this.cloudfront = new CloudFrontClient({ region: awsRegion });
    this.eventBridge = new EventBridgeClient({ region: awsRegion });
  }

  /**
   * Handle MediaConvert job completion
   */
  async handle(event: MediaConvertJobCompleteEvent): Promise<void> {
    const { status, jobId, outputGroupDetails, userMetadata, errorMessage } = event.detail;
    const { videoId, userId } = userMetadata;

    logger.info({ videoId, jobId, status }, 'MediaConvert job completed');

    try {
      const video = await this.videoRepository.findById(videoId);
      if (!video) {
        logger.error({ videoId }, 'Video not found for completed transcode job');
        return;
      }

      if (status === 'COMPLETE') {
        await this.handleSuccess(video, outputGroupDetails);
      } else if (status === 'ERROR') {
        await this.handleFailure(video, errorMessage || 'Unknown error');
      } else if (status === 'CANCELED') {
        await this.handleCanceled(video);
      }
    } catch (error) {
      logger.error({ error, videoId, jobId }, 'Failed to handle transcode completion');
      throw error;
    }
  }

  /**
   * Handle successful transcoding
   */
  private async handleSuccess(
    video: Video,
    outputGroupDetails: MediaConvertJobCompleteEvent['detail']['outputGroupDetails'],
  ): Promise<void> {
    const videoId = video.id;

    // Parse output files
    const variants = this.parseOutputVariants(outputGroupDetails, video.authorId, videoId);
    const thumbnails = this.parseThumbnails(outputGroupDetails, video.authorId, videoId);

    // Update video entity
    const updatedVideo: Partial<Video> = {
      ...video,
      status: 'ready',
      processingStatus: 'completed',
      outputVariants: variants.map(v => ({
        quality: v.quality,
        width: v.width,
        height: v.height,
        url: v.url,
        bitrate: v.bitrate,
      })),
      thumbnailUrl: thumbnails[1] || thumbnails[0], // Use middle thumbnail as default
      thumbnails: thumbnails,
      hlsManifestUrl: `https://${this.cloudfrontDomain}/videos/${video.authorId}/${videoId}/hls/master.m3u8`,
      updatedAt: new Date(),
    };

    await this.videoRepository.update(videoId, updatedVideo);

    // Invalidate CloudFront cache
    await this.invalidateCache([`/videos/${video.authorId}/${videoId}/*`]);

    // Dispatch video.published event
    await this.dispatchVideoPublishedEvent(videoId, video.authorId);

    logger.info({ videoId, variantCount: variants.length }, 'Video processing completed successfully');
  }

  /**
   * Handle failed transcoding
   */
  private async handleFailure(video: Video, errorMessage: string): Promise<void> {
    const videoId = video.id;
    const retryCount = (video.processingRetryCount || 0) + 1;

    if (retryCount < this.maxRetries) {
      // Retry transcoding
      logger.warn({ videoId, retryCount, errorMessage }, 'Transcoding failed, retrying');

      await this.videoRepository.update(videoId, {
        ...video,
        processingStatus: 'retrying',
        processingRetryCount: retryCount,
        processingError: errorMessage,
        updatedAt: new Date(),
      });

      // Dispatch retry event (could trigger new transcoding job)
      // TODO: Implement retry logic
    } else {
      // Max retries reached, mark as failed
      logger.error({ videoId, retryCount, errorMessage }, 'Transcoding failed after max retries');

      await this.videoRepository.update(videoId, {
        ...video,
        status: 'failed',
        processingStatus: 'failed',
        processingError: errorMessage,
        updatedAt: new Date(),
      });

      // Notify user of failure
      await this.dispatchVideoFailedEvent(videoId, video.authorId, errorMessage);
    }
  }

  /**
   * Handle canceled transcoding
   */
  private async handleCanceled(video: Video): Promise<void> {
    logger.info({ videoId: video.id }, 'Transcoding canceled');

    await this.videoRepository.update(video.id, {
      ...video,
      status: 'canceled',
      processingStatus: 'canceled',
      updatedAt: new Date(),
    });
  }

  /**
   * Parse output variants from MediaConvert output
   */
  private parseOutputVariants(
    outputGroupDetails: MediaConvertJobCompleteEvent['detail']['outputGroupDetails'],
    userId: string,
    videoId: string,
  ): VideoVariant[] {
    const variants: VideoVariant[] = [];

    for (const group of outputGroupDetails) {
      if (!group.outputDetails) continue;

      for (const output of group.outputDetails) {
        if (!output.outputFilePaths || !output.videoDetails) continue;

        const width = output.videoDetails.widthInPx;
        const height = output.videoDetails.heightInPx;
        const quality = this.determineQuality(height);

        // Parse output file path to get URL
        const filePath = output.outputFilePaths[0];
        const url = filePath.replace('s3://', 'https://' + this.cloudfrontDomain + '/');

        variants.push({
          quality,
          width,
          height,
          url,
          bitrate: this.estimateBitrate(height),
        });
      }
    }

    return variants.sort((a, b) => b.height - a.height); // Sort by quality descending
  }

  /**
   * Parse thumbnail URLs from output
   */
  private parseThumbnails(
    outputGroupDetails: MediaConvertJobCompleteEvent['detail']['outputGroupDetails'],
    userId: string,
    videoId: string,
  ): string[] {
    const thumbnails: string[] = [];

    // Look for thumbnail output group
    const thumbnailGroup = outputGroupDetails.find(g =>
      g.outputDetails?.some(o => o.outputFilePaths?.some(p => p.includes('thumb'))),
    );

    if (thumbnailGroup) {
      for (const output of thumbnailGroup.outputDetails || []) {
        for (const path of output.outputFilePaths || []) {
          const url = path.replace('s3://', 'https://' + this.cloudfrontDomain + '/');
          thumbnails.push(url);
        }
      }
    }

    return thumbnails;
  }

  /**
   * Determine quality label from height
   */
  private determineQuality(height: number): string {
    if (height >= 2160) return '2160p';
    if (height >= 1440) return '1440p';
    if (height >= 1080) return '1080p';
    if (height >= 720) return '720p';
    if (height >= 480) return '480p';
    if (height >= 360) return '360p';
    return '240p';
  }

  /**
   * Estimate bitrate from height
   */
  private estimateBitrate(height: number): number {
    const bitrateMap: Record<number, number> = {
      2160: 20000000,
      1440: 10000000,
      1080: 5000000,
      720: 2800000,
      480: 1400000,
      360: 800000,
      240: 400000,
    };

    return bitrateMap[height] || 1000000;
  }

  /**
   * Invalidate CloudFront cache
   */
  private async invalidateCache(paths: string[]): Promise<void> {
    try {
      await this.cloudfront.send(
        new CreateInvalidationCommand({
          DistributionId: this.cloudfrontDistributionId,
          InvalidationBatch: {
            CallerReference: `video-${Date.now()}`,
            Paths: {
              Quantity: paths.length,
              Items: paths,
            },
          },
        }),
      );

      logger.info({ paths }, 'CloudFront cache invalidated');
    } catch (error) {
      logger.error({ error, paths }, 'Failed to invalidate CloudFront cache');
      // Don't throw - invalidation is not critical
    }
  }

  /**
   * Dispatch video.published event
   */
  private async dispatchVideoPublishedEvent(videoId: string, userId: string): Promise<void> {
    try {
      await this.eventBridge.send(
        new PutEventsCommand({
          Entries: [
            {
              Source: 'social-flow.videos',
              DetailType: 'video.published',
              Detail: JSON.stringify({ videoId, userId, timestamp: new Date() }),
              EventBusName: this.eventBusName,
            },
          ],
        }),
      );
    } catch (error) {
      logger.error({ error, videoId }, 'Failed to dispatch video.published event');
    }
  }

  /**
   * Dispatch video.failed event
   */
  private async dispatchVideoFailedEvent(
    videoId: string,
    userId: string,
    errorMessage: string,
  ): Promise<void> {
    try {
      await this.eventBridge.send(
        new PutEventsCommand({
          Entries: [
            {
              Source: 'social-flow.videos',
              DetailType: 'video.failed',
              Detail: JSON.stringify({ videoId, userId, errorMessage, timestamp: new Date() }),
              EventBusName: this.eventBusName,
            },
          ],
        }),
      );
    } catch (error) {
      logger.error({ error, videoId }, 'Failed to dispatch video.failed event');
    }
  }
}

/**
 * Lambda handler
 */
export async function handler(event: MediaConvertJobCompleteEvent): Promise<void> {
  // Repository would be injected via dependency injection in real implementation
  // For now, placeholder
  const handler = new TranscodeCompleteHandler(
    {} as VideoRepository,
    process.env.AWS_REGION || 'us-east-1',
    process.env.CLOUDFRONT_DISTRIBUTION_ID || '',
    process.env.CLOUDFRONT_DOMAIN || '',
    process.env.EVENT_BUS_NAME || '',
  );

  await handler.handle(event);
}
