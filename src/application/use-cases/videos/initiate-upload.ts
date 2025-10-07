/**
 * Initiate Video Upload Use Case
 * Generates presigned S3 URL for direct upload
 */

import { v4 as uuidv4 } from 'uuid';
import { S3Client, CreateMultipartUploadCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { logger } from '@observability/logger.js';
import { ValidationError, ForbiddenError } from '@utils/errors.js';
import type { VideoRepository } from '@domain/repositories/index.js';
import type { Video } from '@domain/entities/video.js';
import { MediaValidator } from '@application/services/mfa-and-media-validator.js';

export interface InitiateUploadParams {
  userId: string;
  filename: string;
  fileSize: number;
  mimeType: string;
  duration?: number;
  title?: string;
  description?: string;
  isPremiumUser?: boolean;
}

export interface InitiateUploadResult {
  uploadId: string;
  videoId: string;
  presignedUrl: string;
  expiresAt: Date;
  multipartUpload?: {
    uploadId: string;
    key: string;
  };
}

/**
 * Initiate Upload Use Case
 */
export class InitiateUploadUseCase {
  private readonly s3Client: S3Client;
  private readonly videoRepository: VideoRepository;
  private readonly validator: MediaValidator;
  private readonly bucketName: string;
  private readonly cloudfrontDomain: string;

  constructor(
    videoRepository: VideoRepository,
    awsRegion: string,
    bucketName: string,
    cloudfrontDomain: string,
  ) {
    this.videoRepository = videoRepository;
    this.validator = new MediaValidator();
    this.bucketName = bucketName;
    this.cloudfrontDomain = cloudfrontDomain;

    this.s3Client = new S3Client({ region: awsRegion });
  }

  async execute(params: InitiateUploadParams): Promise<InitiateUploadResult> {
    const { userId, filename, fileSize, mimeType, duration, title, description, isPremiumUser = false } = params;

    // Validate file
    const validation = this.validator.validateFile({
      filename,
      mimeType,
      size: fileSize,
      type: 'video',
      isPremiumUser,
    });

    if (!validation.valid) {
      throw new ValidationError(validation.reason || 'Invalid file');
    }

    // Validate duration if provided
    if (duration !== undefined) {
      const durationValidation = this.validator.validateVideoDuration(duration, isPremiumUser);
      if (!durationValidation.valid) {
        throw new ValidationError(durationValidation.reason || 'Invalid video duration');
      }
    }

    // Generate unique IDs
    const videoId = uuidv4();
    const uploadId = uuidv4();

    // Generate S3 key with structure: videos/{userId}/{videoId}/original.mp4
    const extension = this.getFileExtension(filename);
    const s3Key = `videos/${userId}/${videoId}/original.${extension}`;

    // Determine if multipart upload is needed (files > 100 MB)
    const multipartThreshold = 100 * 1024 * 1024; // 100 MB
    const useMultipart = fileSize > multipartThreshold;

    let presignedUrl: string;
    let multipartUploadId: string | undefined;

    if (useMultipart) {
      // Create multipart upload
      const multipartCommand = new CreateMultipartUploadCommand({
        Bucket: this.bucketName,
        Key: s3Key,
        ContentType: mimeType,
        Metadata: {
          userId,
          videoId,
          uploadId,
          originalFilename: filename,
        },
      });

      const multipartResult = await this.s3Client.send(multipartCommand);
      multipartUploadId = multipartResult.UploadId;

      // For multipart, client will request presigned URLs for each part
      // Return upload details for client-side handling
      presignedUrl = ''; // Client will use UploadPart API
    } else {
      // Simple presigned URL for direct upload
      presignedUrl = await this.generatePresignedUrl(s3Key, mimeType, fileSize);
    }

    // Create video entity in PENDING status
    const video: Partial<Video> = {
      id: videoId,
      authorId: userId,
      title: title || this.extractTitle(filename),
      description: description || '',
      status: 'pending',
      s3Key,
      originalFilename: filename,
      fileSize,
      mimeType,
      duration: duration || 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Save to repository
    await this.videoRepository.create(video as Video);

    logger.info({ videoId, userId, uploadId, useMultipart }, 'Video upload initiated');

    return {
      uploadId,
      videoId,
      presignedUrl,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes
      multipartUpload: useMultipart && multipartUploadId
        ? {
            uploadId: multipartUploadId,
            key: s3Key,
          }
        : undefined,
    };
  }

  /**
   * Generate presigned URL for S3 upload
   */
  private async generatePresignedUrl(
    key: string,
    contentType: string,
    contentLength: number,
  ): Promise<string> {
    const command = new CreateMultipartUploadCommand({
      Bucket: this.bucketName,
      Key: key,
      ContentType: contentType,
      ContentLength: contentLength,
    });

    return await getSignedUrl(this.s3Client, command, {
      expiresIn: 15 * 60, // 15 minutes
    });
  }

  /**
   * Extract file extension
   */
  private getFileExtension(filename: string): string {
    const parts = filename.split('.');
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : 'mp4';
  }

  /**
   * Extract title from filename
   */
  private extractTitle(filename: string): string {
    // Remove extension and replace underscores/dashes with spaces
    const nameWithoutExt = filename.replace(/\.[^/.]+$/, '');
    return nameWithoutExt.replace(/[_-]/g, ' ').slice(0, 100);
  }
}
