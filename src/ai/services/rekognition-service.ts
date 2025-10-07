/**
 * Amazon Rekognition Service
 * 
 * Provides computer vision capabilities for images and videos:
 * - Face detection, analysis, and recognition
 * - Object and scene detection
 * - Celebrity recognition
 * - Text detection (OCR)
 * - Content moderation (inappropriate content)
 * - Video analysis (labels, faces, people, celebrities)
 * - Custom labels for domain-specific detection
 */

import {
  RekognitionClient,
  DetectFacesCommand,
  DetectLabelsCommand,
  DetectModerationLabelsCommand,
  DetectTextCommand,
  RecognizeCelebritiesCommand,
  SearchFacesByImageCommand,
  IndexFacesCommand,
  CreateCollectionCommand,
  StartLabelDetectionCommand,
  GetLabelDetectionCommand,
  StartFaceDetectionCommand,
  GetFaceDetectionCommand,
  StartContentModerationCommand,
  GetContentModerationCommand,
  StartPersonTrackingCommand,
  GetPersonTrackingCommand,
  DetectCustomLabelsCommand,
} from '@aws-sdk/client-rekognition';
import { config } from '@config/index.js';
import { logger } from '@observability/logger.js';
import { metricsService } from '@observability/metrics.js';
import { trace } from '@observability/tracing.js';

export interface FaceAnalysis {
  boundingBox: {
    width: number;
    height: number;
    left: number;
    top: number;
  };
  confidence: number;
  ageRange: { low: number; high: number };
  gender: { value: string; confidence: number };
  emotions: Array<{ type: string; confidence: number }>;
  attributes: {
    eyesOpen: boolean;
    mouthOpen: boolean;
    smile: boolean;
    sunglasses: boolean;
    eyeglasses: boolean;
    beard: boolean;
    mustache: boolean;
  };
  quality: {
    brightness: number;
    sharpness: number;
  };
}

export interface LabelDetection {
  name: string;
  confidence: number;
  instances?: Array<{
    boundingBox: {
      width: number;
      height: number;
      left: number;
      top: number;
    };
    confidence: number;
  }>;
  parents?: string[];
}

export interface ModerationLabel {
  name: string;
  confidence: number;
  parentName?: string;
}

export interface TextDetection {
  text: string;
  type: 'LINE' | 'WORD';
  confidence: number;
  geometry: {
    boundingBox: {
      width: number;
      height: number;
      left: number;
      top: number;
    };
  };
}

export interface VideoAnalysisJob {
  jobId: string;
  status: 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED';
  videoMetadata?: {
    codec: string;
    durationMillis: number;
    format: string;
    frameRate: number;
    frameHeight: number;
    frameWidth: number;
  };
}

export class RekognitionService {
  private client: RekognitionClient;
  private faceCollectionName: string = 'socialflow-faces';

  constructor() {
    this.client = new RekognitionClient({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    this.initializeFaceCollection();
    logger.info('Rekognition service initialized');
  }

  /**
   * Initialize face collection for face recognition
   */
  private async initializeFaceCollection(): Promise<void> {
    try {
      await this.client.send(
        new CreateCollectionCommand({
          CollectionId: this.faceCollectionName,
        }),
      );
      logger.info('Face collection created', { collectionName: this.faceCollectionName });
    } catch (error: any) {
      if (error.name !== 'ResourceAlreadyExistsException') {
        logger.warn('Face collection already exists');
      }
    }
  }

  /**
   * Detect faces in an image with detailed attributes
   */
  @trace()
  async detectFaces(imageS3Key: string): Promise<FaceAnalysis[]> {
    const startTime = Date.now();

    try {
      const command = new DetectFacesCommand({
        Image: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: imageS3Key,
          },
        },
        Attributes: ['ALL'], // Get all face attributes
      });

      const response = await this.client.send(command);

      const faces: FaceAnalysis[] =
        response.FaceDetails?.map((face) => ({
          boundingBox: {
            width: face.BoundingBox?.Width || 0,
            height: face.BoundingBox?.Height || 0,
            left: face.BoundingBox?.Left || 0,
            top: face.BoundingBox?.Top || 0,
          },
          confidence: face.Confidence || 0,
          ageRange: {
            low: face.AgeRange?.Low || 0,
            high: face.AgeRange?.High || 100,
          },
          gender: {
            value: face.Gender?.Value || 'Unknown',
            confidence: face.Gender?.Confidence || 0,
          },
          emotions:
            face.Emotions?.map((e) => ({
              type: e.Type || '',
              confidence: e.Confidence || 0,
            })) || [],
          attributes: {
            eyesOpen: face.EyesOpen?.Value || false,
            mouthOpen: face.MouthOpen?.Value || false,
            smile: face.Smile?.Value || false,
            sunglasses: face.Sunglasses?.Value || false,
            eyeglasses: face.Eyeglasses?.Value || false,
            beard: face.Beard?.Value || false,
            mustache: face.Mustache?.Value || false,
          },
          quality: {
            brightness: face.Quality?.Brightness || 0,
            sharpness: face.Quality?.Sharpness || 0,
          },
        })) || [];

      await metricsService.recordLatency('RekognitionFaceDetection', Date.now() - startTime);

      return faces;
    } catch (error) {
      logger.error('Failed to detect faces', { error, imageS3Key });
      throw error;
    }
  }

  /**
   * Detect objects and scenes in an image
   */
  @trace()
  async detectLabels(
    imageS3Key: string,
    maxLabels: number = 50,
    minConfidence: number = 70,
  ): Promise<LabelDetection[]> {
    try {
      const command = new DetectLabelsCommand({
        Image: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: imageS3Key,
          },
        },
        MaxLabels: maxLabels,
        MinConfidence: minConfidence,
      });

      const response = await this.client.send(command);

      return (
        response.Labels?.map((label) => ({
          name: label.Name || '',
          confidence: label.Confidence || 0,
          instances: label.Instances?.map((inst) => ({
            boundingBox: {
              width: inst.BoundingBox?.Width || 0,
              height: inst.BoundingBox?.Height || 0,
              left: inst.BoundingBox?.Left || 0,
              top: inst.BoundingBox?.Top || 0,
            },
            confidence: inst.Confidence || 0,
          })),
          parents: label.Parents?.map((p) => p.Name || ''),
        })) || []
      );
    } catch (error) {
      logger.error('Failed to detect labels', { error, imageS3Key });
      throw error;
    }
  }

  /**
   * Detect inappropriate or offensive content
   */
  @trace()
  async moderateContent(
    imageS3Key: string,
    minConfidence: number = 60,
  ): Promise<{
    isInappropriate: boolean;
    labels: ModerationLabel[];
    categories: string[];
  }> {
    try {
      const command = new DetectModerationLabelsCommand({
        Image: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: imageS3Key,
          },
        },
        MinConfidence: minConfidence,
      });

      const response = await this.client.send(command);

      const labels: ModerationLabel[] =
        response.ModerationLabels?.map((label) => ({
          name: label.Name || '',
          confidence: label.Confidence || 0,
          parentName: label.ParentName,
        })) || [];

      const categories = Array.from(new Set(labels.map((l) => l.parentName).filter(Boolean)));

      await metricsService.recordCustomMetric('RekognitionContentModeration', 1, {
        isInappropriate: labels.length > 0 ? 'true' : 'false',
      });

      return {
        isInappropriate: labels.length > 0,
        labels,
        categories: categories as string[],
      };
    } catch (error) {
      logger.error('Failed to moderate content', { error, imageS3Key });
      throw error;
    }
  }

  /**
   * Extract text from images (OCR)
   */
  @trace()
  async detectText(imageS3Key: string): Promise<TextDetection[]> {
    try {
      const command = new DetectTextCommand({
        Image: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: imageS3Key,
          },
        },
      });

      const response = await this.client.send(command);

      return (
        response.TextDetections?.map((text) => ({
          text: text.DetectedText || '',
          type: (text.Type as 'LINE' | 'WORD') || 'WORD',
          confidence: text.Confidence || 0,
          geometry: {
            boundingBox: {
              width: text.Geometry?.BoundingBox?.Width || 0,
              height: text.Geometry?.BoundingBox?.Height || 0,
              left: text.Geometry?.BoundingBox?.Left || 0,
              top: text.Geometry?.BoundingBox?.Top || 0,
            },
          },
        })) || []
      );
    } catch (error) {
      logger.error('Failed to detect text', { error, imageS3Key });
      throw error;
    }
  }

  /**
   * Recognize celebrities in an image
   */
  @trace()
  async recognizeCelebrities(imageS3Key: string): Promise<
    Array<{
      name: string;
      matchConfidence: number;
      faceDetails: Partial<FaceAnalysis>;
      urls: string[];
    }>
  > {
    try {
      const command = new RecognizeCelebritiesCommand({
        Image: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: imageS3Key,
          },
        },
      });

      const response = await this.client.send(command);

      return (
        response.CelebrityFaces?.map((celeb) => ({
          name: celeb.Name || 'Unknown',
          matchConfidence: celeb.MatchConfidence || 0,
          faceDetails: {
            boundingBox: {
              width: celeb.Face?.BoundingBox?.Width || 0,
              height: celeb.Face?.BoundingBox?.Height || 0,
              left: celeb.Face?.BoundingBox?.Left || 0,
              top: celeb.Face?.BoundingBox?.Top || 0,
            },
            confidence: celeb.Face?.Confidence || 0,
          } as Partial<FaceAnalysis>,
          urls: celeb.Urls || [],
        })) || []
      );
    } catch (error) {
      logger.error('Failed to recognize celebrities', { error, imageS3Key });
      throw error;
    }
  }

  /**
   * Index a face for later recognition
   */
  @trace()
  async indexFace(imageS3Key: string, userId: string): Promise<string> {
    try {
      const command = new IndexFacesCommand({
        CollectionId: this.faceCollectionName,
        Image: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: imageS3Key,
          },
        },
        ExternalImageId: userId,
        MaxFaces: 1,
        QualityFilter: 'AUTO',
        DetectionAttributes: ['ALL'],
      });

      const response = await this.client.send(command);

      const faceId = response.FaceRecords?.[0]?.Face?.FaceId;
      if (!faceId) {
        throw new Error('No face detected in image');
      }

      logger.info('Face indexed successfully', { userId, faceId });
      return faceId;
    } catch (error) {
      logger.error('Failed to index face', { error, imageS3Key, userId });
      throw error;
    }
  }

  /**
   * Search for similar faces in the collection
   */
  @trace()
  async searchFacesByImage(
    imageS3Key: string,
    threshold: number = 80,
    maxFaces: number = 10,
  ): Promise<
    Array<{
      faceId: string;
      userId: string;
      similarity: number;
    }>
  > {
    try {
      const command = new SearchFacesByImageCommand({
        CollectionId: this.faceCollectionName,
        Image: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: imageS3Key,
          },
        },
        FaceMatchThreshold: threshold,
        MaxFaces: maxFaces,
      });

      const response = await this.client.send(command);

      return (
        response.FaceMatches?.map((match) => ({
          faceId: match.Face?.FaceId || '',
          userId: match.Face?.ExternalImageId || '',
          similarity: match.Similarity || 0,
        })) || []
      );
    } catch (error) {
      logger.error('Failed to search faces', { error, imageS3Key });
      throw error;
    }
  }

  /**
   * Start video label detection (async)
   */
  @trace()
  async startVideoLabelDetection(videoS3Key: string): Promise<string> {
    try {
      const command = new StartLabelDetectionCommand({
        Video: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: videoS3Key,
          },
        },
        MinConfidence: 70,
        NotificationChannel: {
          SNSTopicArn: config.aws.sns.topics.rekognition,
          RoleArn: config.aws.iam.rekognitionRole,
        },
      });

      const response = await this.client.send(command);
      const jobId = response.JobId;

      if (!jobId) {
        throw new Error('Failed to start video analysis job');
      }

      logger.info('Video label detection started', { jobId, videoS3Key });
      return jobId;
    } catch (error) {
      logger.error('Failed to start video label detection', { error, videoS3Key });
      throw error;
    }
  }

  /**
   * Get video label detection results
   */
  @trace()
  async getVideoLabelDetection(jobId: string): Promise<VideoAnalysisJob & { labels?: any[] }> {
    try {
      const command = new GetLabelDetectionCommand({
        JobId: jobId,
      });

      const response = await this.client.send(command);

      return {
        jobId,
        status: response.JobStatus as 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED',
        videoMetadata: response.VideoMetadata
          ? {
              codec: response.VideoMetadata.Codec || '',
              durationMillis: response.VideoMetadata.DurationMillis || 0,
              format: response.VideoMetadata.Format || '',
              frameRate: response.VideoMetadata.FrameRate || 0,
              frameHeight: response.VideoMetadata.FrameHeight || 0,
              frameWidth: response.VideoMetadata.FrameWidth || 0,
            }
          : undefined,
        labels: response.Labels || [],
      };
    } catch (error) {
      logger.error('Failed to get video label detection results', { error, jobId });
      throw error;
    }
  }

  /**
   * Start video content moderation (async)
   */
  @trace()
  async startVideoContentModeration(videoS3Key: string): Promise<string> {
    try {
      const command = new StartContentModerationCommand({
        Video: {
          S3Object: {
            Bucket: config.aws.s3.buckets.media,
            Name: videoS3Key,
          },
        },
        MinConfidence: 60,
        NotificationChannel: {
          SNSTopicArn: config.aws.sns.topics.rekognition,
          RoleArn: config.aws.iam.rekognitionRole,
        },
      });

      const response = await this.client.send(command);
      return response.JobId || '';
    } catch (error) {
      logger.error('Failed to start video content moderation', { error, videoS3Key });
      throw error;
    }
  }

  /**
   * Get video content moderation results
   */
  @trace()
  async getVideoContentModeration(jobId: string): Promise<VideoAnalysisJob & { labels?: any[] }> {
    try {
      const command = new GetContentModerationCommand({
        JobId: jobId,
      });

      const response = await this.client.send(command);

      return {
        jobId,
        status: response.JobStatus as 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED',
        labels: response.ModerationLabels || [],
      };
    } catch (error) {
      logger.error('Failed to get video content moderation results', { error, jobId });
      throw error;
    }
  }

  // Singleton
  private static instance: RekognitionService;

  public static getInstance(): RekognitionService {
    if (!RekognitionService.instance) {
      RekognitionService.instance = new RekognitionService();
    }
    return RekognitionService.instance;
  }
}

export const rekognitionService = RekognitionService.getInstance();
