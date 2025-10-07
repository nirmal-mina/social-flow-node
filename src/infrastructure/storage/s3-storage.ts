import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  CopyObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { config } from '@config/index.js';
import type { StorageService } from '@domain/repositories/index.js';
import { logger } from '@observability/logger.js';
import { metricsService } from '@observability/metrics.js';
import { trace } from '@observability/tracing.js';

/**
 * S3 Storage Service Implementation
 * Handles file uploads, downloads, and presigned URL generation
 */
export class S3StorageService implements StorageService {
  private readonly client: S3Client;

  constructor() {
    this.client = new S3Client({ region: config.region });
  }

  @trace('S3.GenerateUploadUrl')
  async generateUploadUrl(key: string, contentType: string, expiresIn = 3600): Promise<string> {
    try {
      const bucket = this.getBucketForKey(key);
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
      });

      const url = await getSignedUrl(this.client, command, { expiresIn });
      await metricsService.putMetric('S3.PresignedUrl', 1, 'Count', { Operation: 'Upload' });

      logger.info({ key, bucket, contentType }, 'Generated upload URL');
      return url;
    } catch (error) {
      logger.error({ error, key }, 'Failed to generate upload URL');
      throw error;
    }
  }

  @trace('S3.GenerateDownloadUrl')
  async generateDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
    try {
      const bucket = this.getBucketForKey(key);
      const command = new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      });

      const url = await getSignedUrl(this.client, command, { expiresIn });
      await metricsService.putMetric('S3.PresignedUrl', 1, 'Count', { Operation: 'Download' });

      return url;
    } catch (error) {
      logger.error({ error, key }, 'Failed to generate download URL');
      throw error;
    }
  }

  @trace('S3.UploadFile')
  async uploadFile(key: string, buffer: Buffer, contentType: string): Promise<void> {
    try {
      const bucket = this.getBucketForKey(key);
      await this.client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
        }),
      );

      await metricsService.putMetric('S3.Upload', 1, 'Count');
      logger.info({ key, bucket, size: buffer.length }, 'Uploaded file');
    } catch (error) {
      logger.error({ error, key }, 'Failed to upload file');
      throw error;
    }
  }

  @trace('S3.DeleteFile')
  async deleteFile(key: string): Promise<void> {
    try {
      const bucket = this.getBucketForKey(key);
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );

      await metricsService.putMetric('S3.Delete', 1, 'Count');
      logger.info({ key, bucket }, 'Deleted file');
    } catch (error) {
      logger.error({ error, key }, 'Failed to delete file');
      throw error;
    }
  }

  @trace('S3.CopyFile')
  async copyFile(sourceKey: string, destKey: string): Promise<void> {
    try {
      const sourceBucket = this.getBucketForKey(sourceKey);
      const destBucket = this.getBucketForKey(destKey);

      await this.client.send(
        new CopyObjectCommand({
          CopySource: `${sourceBucket}/${sourceKey}`,
          Bucket: destBucket,
          Key: destKey,
        }),
      );

      await metricsService.putMetric('S3.Copy', 1, 'Count');
      logger.info({ sourceKey, destKey }, 'Copied file');
    } catch (error) {
      logger.error({ error, sourceKey, destKey }, 'Failed to copy file');
      throw error;
    }
  }

  @trace('S3.FileExists')
  async fileExists(key: string): Promise<boolean> {
    try {
      const bucket = this.getBucketForKey(key);
      await this.client.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );

      return true;
    } catch (error) {
      if ((error as { name?: string }).name === 'NotFound') {
        return false;
      }
      logger.error({ error, key }, 'Failed to check file existence');
      throw error;
    }
  }

  /**
   * Determine S3 bucket based on key prefix
   */
  private getBucketForKey(key: string): string {
    if (key.startsWith('uploads/')) return config.s3.bucketUploads;
    if (key.startsWith('transcoded/')) return config.s3.bucketTranscoded;
    if (key.startsWith('thumbnails/')) return config.s3.bucketThumbnails;
    if (key.startsWith('user-media/')) return config.s3.bucketUserMedia;
    if (key.startsWith('analytics/')) return config.s3.bucketAnalytics;

    // Default to uploads bucket
    return config.s3.bucketUploads;
  }

  /**
   * Get CloudFront URL if available
   */
  getCloudFrontUrl(key: string): string | null {
    if (!config.s3.cloudFrontDomain) return null;
    return `https://${config.s3.cloudFrontDomain}/${key}`;
  }
}

export const s3StorageService = new S3StorageService();
