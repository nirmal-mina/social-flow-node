/**
 * Finalize Video Upload Use Case
 * Triggered by S3 ObjectCreated event
 */

import { logger } from '@observability/logger.js';
import { NotFoundError, ValidationError } from '@utils/errors.js';
import type { VideoRepository } from '@domain/repositories/index.js';
import type { Video } from '@domain/entities/video.js';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';

export interface FinalizeUploadParams {
  videoId: string;
  s3Key: string;
  s3Bucket: string;
  fileSize: number;
  etag: string;
}

export interface FinalizeUploadResult {
  videoId: string;
  status: 'processing' | 'failed';
  jobId?: string;
}

/**
 * Finalize Upload Use Case
 * Validates upload and triggers transcoding
 */
export class FinalizeUploadUseCase {
  private readonly videoRepository: VideoRepository;
  private readonly eventBridge: EventBridgeClient;
  private readonly eventBusName: string;

  constructor(
    videoRepository: VideoRepository,
    awsRegion: string,
    eventBusName: string,
  ) {
    this.videoRepository = videoRepository;
    this.eventBusName = eventBusName;
    this.eventBridge = new EventBridgeClient({ region: awsRegion });
  }

  async execute(params: FinalizeUploadParams): Promise<FinalizeUploadResult> {
    const { videoId, s3Key, s3Bucket, fileSize, etag } = params;

    // Get video entity
    const video = await this.videoRepository.findById(videoId);
    if (!video) {
      throw new NotFoundError('Video not found', 'Video', videoId);
    }

    // Validate video is in pending status
    if (video.status !== 'pending') {
      throw new ValidationError(`Video is not in pending status: ${video.status}`);
    }

    // Update video to processing status
    const updatedVideo: Partial<Video> = {
      ...video,
      status: 'processing',
      fileSize,
      s3Key,
      updatedAt: new Date(),
    };

    await this.videoRepository.update(videoId, updatedVideo);

    // Dispatch video.uploaded event to EventBridge
    await this.dispatchVideoUploadedEvent({
      videoId,
      userId: video.authorId,
      s3Bucket,
      s3Key,
      fileSize,
      etag,
      mimeType: video.mimeType,
      duration: video.duration,
    });

    logger.info({ videoId, s3Key, fileSize }, 'Video upload finalized, transcoding queued');

    return {
      videoId,
      status: 'processing',
    };
  }

  /**
   * Dispatch video.uploaded event to EventBridge
   */
  private async dispatchVideoUploadedEvent(data: {
    videoId: string;
    userId: string;
    s3Bucket: string;
    s3Key: string;
    fileSize: number;
    etag: string;
    mimeType: string;
    duration: number;
  }): Promise<void> {
    try {
      await this.eventBridge.send(
        new PutEventsCommand({
          Entries: [
            {
              Source: 'social-flow.videos',
              DetailType: 'video.uploaded',
              Detail: JSON.stringify(data),
              EventBusName: this.eventBusName,
            },
          ],
        }),
      );

      logger.info({ videoId: data.videoId }, 'video.uploaded event dispatched');
    } catch (error) {
      logger.error({ error, videoId: data.videoId }, 'Failed to dispatch video.uploaded event');
      throw error;
    }
  }
}
