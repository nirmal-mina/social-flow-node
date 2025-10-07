/**
 * Amazon SageMaker Service
 * 
 * Provides integration with SageMaker for custom ML model training, deployment, and inference.
 * Supports:
 * - Custom content moderation models
 * - Personalized recommendation models
 * - Video quality assessment models
 * - Trend prediction models
 * - A/B testing for model comparison
 */

import {
  SageMakerClient,
  CreateTrainingJobCommand,
  DescribeTrainingJobCommand,
  CreateModelCommand,
  CreateEndpointConfigCommand,
  CreateEndpointCommand,
  DeleteEndpointCommand,
  InvokeEndpointCommand,
  ListTrainingJobsCommand,
  UpdateEndpointCommand,
  DescribeEndpointCommand,
} from '@aws-sdk/client-sagemaker';
import {
  SageMakerRuntimeClient,
  InvokeEndpointCommand as RuntimeInvokeEndpointCommand,
} from '@aws-sdk/client-sagemaker-runtime';
import { config } from '@/config';
import { logger } from '@/observability/logger';
import { metricsService } from '@/observability/metrics';
import { trace } from '@/observability/tracing';

export enum ModelType {
  CONTENT_MODERATION = 'content-moderation',
  RECOMMENDATIONS = 'recommendations',
  VIDEO_QUALITY = 'video-quality',
  TREND_PREDICTION = 'trend-prediction',
  SENTIMENT_ANALYSIS = 'sentiment-analysis',
  SPAM_DETECTION = 'spam-detection',
}

export interface TrainingJobConfig {
  modelName: string;
  modelType: ModelType;
  trainingDataS3Uri: string;
  validationDataS3Uri?: string;
  instanceType: string;
  instanceCount: number;
  maxRuntimeInSeconds: number;
  hyperparameters: Record<string, string>;
  outputS3Uri: string;
}

export interface ModelEndpointConfig {
  modelName: string;
  endpointName: string;
  instanceType: string;
  initialInstanceCount: number;
  variantName?: string;
}

export interface InferenceRequest {
  endpointName: string;
  inputData: unknown;
  contentType?: string;
  accept?: string;
}

export interface InferenceResult {
  predictions: unknown;
  modelName: string;
  latencyMs: number;
  invocationTime: Date;
}

export class SageMakerService {
  private client: SageMakerClient;
  private runtimeClient: SageMakerRuntimeClient;
  private endpointCache: Map<string, string> = new Map();

  constructor() {
    this.client = new SageMakerClient({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    this.runtimeClient = new SageMakerRuntimeClient({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    logger.info('SageMaker service initialized');
  }

  /**
   * Create and start a model training job
   */
  @trace()
  async createTrainingJob(jobConfig: TrainingJobConfig): Promise<string> {
    const jobName = `${jobConfig.modelType}-${Date.now()}`;

    try {
      const command = new CreateTrainingJobCommand({
        TrainingJobName: jobName,
        RoleArn: config.aws.sageMaker.roleArn,
        AlgorithmSpecification: {
          TrainingImage: this.getTrainingImage(jobConfig.modelType),
          TrainingInputMode: 'File',
        },
        InputDataConfig: [
          {
            ChannelName: 'training',
            DataSource: {
              S3DataSource: {
                S3DataType: 'S3Prefix',
                S3Uri: jobConfig.trainingDataS3Uri,
                S3DataDistributionType: 'FullyReplicated',
              },
            },
            ContentType: 'application/x-parquet',
          },
          ...(jobConfig.validationDataS3Uri
            ? [
                {
                  ChannelName: 'validation',
                  DataSource: {
                    S3DataSource: {
                      S3DataType: 'S3Prefix',
                      S3Uri: jobConfig.validationDataS3Uri,
                      S3DataDistributionType: 'FullyReplicated',
                    },
                  },
                  ContentType: 'application/x-parquet',
                },
              ]
            : []),
        ],
        OutputDataConfig: {
          S3OutputPath: jobConfig.outputS3Uri,
        },
        ResourceConfig: {
          InstanceType: jobConfig.instanceType,
          InstanceCount: jobConfig.instanceCount,
          VolumeSizeInGB: 100,
        },
        StoppingCondition: {
          MaxRuntimeInSeconds: jobConfig.maxRuntimeInSeconds,
        },
        HyperParameters: jobConfig.hyperparameters,
        Tags: [
          { Key: 'Environment', Value: config.environment },
          { Key: 'ModelType', Value: jobConfig.modelType },
          { Key: 'Application', Value: 'SocialFlow' },
        ],
      });

      await this.client.send(command);

      logger.info('Training job created', {
        jobName,
        modelType: jobConfig.modelType,
      });

      await metricsService.recordCustomMetric('SageMakerTrainingJobCreated', 1, {
        modelType: jobConfig.modelType,
      });

      return jobName;
    } catch (error) {
      logger.error('Failed to create training job', { error, jobConfig });
      throw error;
    }
  }

  /**
   * Get training job status and metrics
   */
  @trace()
  async getTrainingJobStatus(jobName: string): Promise<{
    status: string;
    trainingTimeSeconds?: number;
    finalMetrics?: Record<string, number>;
    failureReason?: string;
  }> {
    try {
      const command = new DescribeTrainingJobCommand({
        TrainingJobName: jobName,
      });

      const response = await this.client.send(command);

      return {
        status: response.TrainingJobStatus || 'Unknown',
        trainingTimeSeconds: response.TrainingTimeInSeconds,
        finalMetrics: this.parseTrainingMetrics(response.FinalMetricDataList),
        failureReason: response.FailureReason,
      };
    } catch (error) {
      logger.error('Failed to get training job status', { error, jobName });
      throw error;
    }
  }

  /**
   * Deploy trained model to an endpoint
   */
  @trace()
  async deployModel(config: ModelEndpointConfig): Promise<string> {
    const { modelName, endpointName, instanceType, initialInstanceCount, variantName } = config;

    try {
      // 1. Create model
      await this.client.send(
        new CreateModelCommand({
          ModelName: modelName,
          PrimaryContainer: {
            Image: this.getInferenceImage(modelName),
            ModelDataUrl: `s3://${this.config.aws.s3.buckets.models}/${modelName}/model.tar.gz`,
          },
          ExecutionRoleArn: this.config.aws.sageMaker.roleArn,
        }),
      );

      // 2. Create endpoint configuration
      const endpointConfigName = `${endpointName}-config-${Date.now()}`;
      await this.client.send(
        new CreateEndpointConfigCommand({
          EndpointConfigName: endpointConfigName,
          ProductionVariants: [
            {
              VariantName: variantName || 'primary',
              ModelName: modelName,
              InstanceType: instanceType,
              InitialInstanceCount: initialInstanceCount,
              InitialVariantWeight: 1.0,
            },
          ],
        }),
      );

      // 3. Create endpoint
      await this.client.send(
        new CreateEndpointCommand({
          EndpointName: endpointName,
          EndpointConfigName: endpointConfigName,
        }),
      );

      // Cache endpoint
      this.endpointCache.set(modelName, endpointName);

      logger.info('Model deployed successfully', {
        modelName,
        endpointName,
        instanceType,
      });

      await metricsService.recordCustomMetric('SageMakerEndpointDeployed', 1, {
        modelName,
      });

      return endpointName;
    } catch (error) {
      logger.error('Failed to deploy model', { error, config });
      throw error;
    }
  }

  /**
   * Invoke model endpoint for real-time inference
   */
  @trace()
  async invokeEndpoint(request: InferenceRequest): Promise<InferenceResult> {
    const startTime = Date.now();

    try {
      const command = new RuntimeInvokeEndpointCommand({
        EndpointName: request.endpointName,
        Body: JSON.stringify(request.inputData),
        ContentType: request.contentType || 'application/json',
        Accept: request.accept || 'application/json',
      });

      const response = await this.runtimeClient.send(command);
      const predictions = JSON.parse(new TextDecoder().decode(response.Body));

      const latencyMs = Date.now() - startTime;

      await metricsService.recordLatency('SageMakerInference', latencyMs, {
        endpointName: request.endpointName,
      });

      return {
        predictions,
        modelName: request.endpointName,
        latencyMs,
        invocationTime: new Date(),
      };
    } catch (error) {
      logger.error('Failed to invoke endpoint', { error, request });
      await metricsService.recordError('SageMakerInferenceError', {
        endpointName: request.endpointName,
      });
      throw error;
    }
  }

  /**
   * Update endpoint with new model or instance configuration
   */
  @trace()
  async updateEndpoint(
    endpointName: string,
    newModelName?: string,
    newInstanceCount?: number,
  ): Promise<void> {
    try {
      const endpointConfigName = `${endpointName}-config-${Date.now()}`;

      // Create new endpoint config
      await this.client.send(
        new CreateEndpointConfigCommand({
          EndpointConfigName: endpointConfigName,
          ProductionVariants: [
            {
              VariantName: 'primary',
              ModelName: newModelName || endpointName,
              InstanceType: 'ml.m5.xlarge',
              InitialInstanceCount: newInstanceCount || 1,
              InitialVariantWeight: 1.0,
            },
          ],
        }),
      );

      // Update endpoint
      await this.client.send(
        new UpdateEndpointCommand({
          EndpointName: endpointName,
          EndpointConfigName: endpointConfigName,
        }),
      );

      logger.info('Endpoint updated', { endpointName, newModelName, newInstanceCount });
    } catch (error) {
      logger.error('Failed to update endpoint', { error, endpointName });
      throw error;
    }
  }

  /**
   * Delete endpoint and release resources
   */
  @trace()
  async deleteEndpoint(endpointName: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteEndpointCommand({
          EndpointName: endpointName,
        }),
      );

      this.endpointCache.delete(endpointName);

      logger.info('Endpoint deleted', { endpointName });
    } catch (error) {
      logger.error('Failed to delete endpoint', { error, endpointName });
      throw error;
    }
  }

  /**
   * Get endpoint metrics (invocations, latency, errors)
   */
  @trace()
  async getEndpointMetrics(endpointName: string): Promise<{
    invocations: number;
    modelLatency: number;
    overhead: number;
  }> {
    try {
      const command = new DescribeEndpointCommand({
        EndpointName: endpointName,
      });

      const response = await this.client.send(command);

      // In production, query CloudWatch metrics
      return {
        invocations: 0, // Would query CloudWatch
        modelLatency: 0,
        overhead: 0,
      };
    } catch (error) {
      logger.error('Failed to get endpoint metrics', { error, endpointName });
      throw error;
    }
  }

  /**
   * Content moderation inference
   */
  async moderateContent(content: {
    text?: string;
    imageUrl?: string;
    videoUrl?: string;
  }): Promise<{
    isNsfw: boolean;
    isSpam: boolean;
    isToxic: boolean;
    isViolent: boolean;
    confidence: number;
    categories: Record<string, number>;
  }> {
    const result = await this.invokeEndpoint({
      endpointName: config.aws.sageMaker.endpoints.moderation,
      inputData: content,
    });

    return result.predictions as any;
  }

  /**
   * Get personalized recommendations
   */
  async getRecommendations(userId: string, count: number = 20): Promise<string[]> {
    const result = await this.invokeEndpoint({
      endpointName: config.aws.sageMaker.endpoints.recommendations,
      inputData: { user_id: userId, count },
    });

    return (result.predictions as any).recommended_items || [];
  }

  /**
   * Predict video quality score
   */
  async predictVideoQuality(videoFeatures: {
    resolution: string;
    bitrate: number;
    framerate: number;
    duration: number;
  }): Promise<{
    qualityScore: number;
    recommendedSettings: Record<string, unknown>;
  }> {
    const result = await this.invokeEndpoint({
      endpointName: config.aws.sageMaker.endpoints.videoQuality,
      inputData: videoFeatures,
    });

    return result.predictions as any;
  }

  /**
   * Private helper methods
   */
  private getTrainingImage(modelType: ModelType): string {
    const imageMap: Record<ModelType, string> = {
      [ModelType.CONTENT_MODERATION]:
        '382416733822.dkr.ecr.us-east-1.amazonaws.com/image-classification:1',
      [ModelType.RECOMMENDATIONS]:
        '382416733822.dkr.ecr.us-east-1.amazonaws.com/factorization-machines:1',
      [ModelType.VIDEO_QUALITY]:
        '382416733822.dkr.ecr.us-east-1.amazonaws.com/xgboost:latest',
      [ModelType.TREND_PREDICTION]:
        '382416733822.dkr.ecr.us-east-1.amazonaws.com/forecasting-deepar:1',
      [ModelType.SENTIMENT_ANALYSIS]:
        '763104351884.dkr.ecr.us-east-1.amazonaws.com/huggingface-pytorch-inference:1.10.2-transformers4.17.0-cpu-py38-ubuntu20.04',
      [ModelType.SPAM_DETECTION]:
        '382416733822.dkr.ecr.us-east-1.amazonaws.com/blazingtext:1',
    };

    return imageMap[modelType];
  }

  private getInferenceImage(modelName: string): string {
    // Return appropriate inference container based on model type
    return '763104351884.dkr.ecr.us-east-1.amazonaws.com/pytorch-inference:1.12.0-cpu-py38';
  }

  private parseTrainingMetrics(
    metricsList: any[] | undefined,
  ): Record<string, number> | undefined {
    if (!metricsList) return undefined;

    const metrics: Record<string, number> = {};
    for (const metric of metricsList) {
      if (metric.MetricName && metric.Value !== undefined) {
        metrics[metric.MetricName] = metric.Value;
      }
    }
    return metrics;
  }

  // Singleton
  private static instance: SageMakerService;
  private config: typeof config;

  public static getInstance(): SageMakerService {
    if (!SageMakerService.instance) {
      SageMakerService.instance = new SageMakerService();
    }
    return SageMakerService.instance;
  }
}

export const sageMakerService = SageMakerService.getInstance();
