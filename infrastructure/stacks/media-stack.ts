import { Stack, type StackProps, Duration, RemovalPolicy, CfnOutput } from 'aws-cdk-lib';
import * as mediaconvert from 'aws-cdk-lib/aws-mediaconvert';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import type { Construct } from 'constructs';
import * as path from 'node:path';

export interface MediaStackProps extends StackProps {
  uploadBucket: s3.IBucket;
  transcodedBucket: s3.IBucket;
  thumbnailBucket: s3.IBucket;
  environment: string;
}

/**
 * CDK Stack for AWS MediaConvert Video Processing Pipeline
 * 
 * Resources:
 * - MediaConvert Job Templates (240p-4K, HLS/DASH)
 * - IAM Roles for MediaConvert
 * - EventBridge Rules for job completion
 * - SNS Topics for notifications
 * - Lambda handlers for job orchestration
 */
export class MediaStack extends Stack {
  public readonly mediaConvertRole: iam.Role;
  public readonly videoIngestFunction: lambda.Function;
  public readonly transcodeCompleteFunction: lambda.Function;
  public readonly jobStatusTopic: sns.Topic;

  constructor(scope: Construct, id: string, props: MediaStackProps) {
    super(scope, id, props);

    // SNS Topic for MediaConvert job status
    this.jobStatusTopic = new sns.Topic(this, 'MediaConvertJobStatus', {
      displayName: `SocialFlow MediaConvert Job Status - ${props.environment}`,
      topicName: `SocialFlow-MediaConvert-JobStatus-${props.environment}`,
    });

    // IAM Role for MediaConvert
    this.mediaConvertRole = new iam.Role(this, 'MediaConvertRole', {
      assumedBy: new iam.ServicePrincipal('mediaconvert.amazonaws.com'),
      description: 'Allows MediaConvert to access S3 buckets',
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonS3ReadOnlyAccess'),
      ],
    });

    // Grant write permissions to output buckets
    props.transcodedBucket.grantWrite(this.mediaConvertRole);
    props.thumbnailBucket.grantWrite(this.mediaConvertRole);

    // Lambda function for video ingest (triggered by S3 upload)
    this.videoIngestFunction = new NodejsFunction(this, 'VideoIngestFunction', {
      entry: path.join(__dirname, '../../src/interfaces/events/video-ingest-handler.ts'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: Duration.seconds(30),
      memorySize: 512,
      environment: {
        MEDIACONVERT_ROLE_ARN: this.mediaConvertRole.roleArn,
        TRANSCODED_BUCKET: props.transcodedBucket.bucketName,
        THUMBNAIL_BUCKET: props.thumbnailBucket.bucketName,
        JOB_STATUS_TOPIC_ARN: this.jobStatusTopic.topicArn,
        REGION: this.region,
      },
      bundling: {
        minify: true,
        sourceMap: true,
        target: 'es2022',
      },
    });

    // Grant permissions
    props.uploadBucket.grantRead(this.videoIngestFunction);
    props.transcodedBucket.grantWrite(this.videoIngestFunction);
    this.jobStatusTopic.grantPublish(this.videoIngestFunction);

    this.videoIngestFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'mediaconvert:CreateJob',
          'mediaconvert:GetJob',
          'mediaconvert:DescribeEndpoints',
        ],
        resources: ['*'],
      }),
    );

    // EventBridge rule for S3 uploads
    const uploadRule = new events.Rule(this, 'VideoUploadRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: {
            name: [props.uploadBucket.bucketName],
          },
          object: {
            key: [{ prefix: 'videos/' }],
          },
        },
      },
    });

    uploadRule.addTarget(new targets.LambdaFunction(this.videoIngestFunction));

    // Lambda function for transcode completion
    this.transcodeCompleteFunction = new NodejsFunction(this, 'TranscodeCompleteFunction', {
      entry: path.join(__dirname, '../../src/interfaces/events/transcode-complete-handler.ts'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: Duration.seconds(60),
      memorySize: 512,
      environment: {
        TRANSCODED_BUCKET: props.transcodedBucket.bucketName,
        DYNAMODB_TABLE: process.env['DYNAMODB_TABLE_MAIN'] || '',
        REGION: this.region,
      },
    });

    // EventBridge rule for MediaConvert completion
    const completionRule = new events.Rule(this, 'MediaConvertCompletionRule', {
      eventPattern: {
        source: ['aws.mediaconvert'],
        detailType: ['MediaConvert Job State Change'],
        detail: {
          status: ['COMPLETE', 'ERROR'],
        },
      },
    });

    completionRule.addTarget(new targets.LambdaFunction(this.transcodeCompleteFunction));

    this.transcodeCompleteFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'dynamodb:UpdateItem',
          'dynamodb:GetItem',
        ],
        resources: [`arn:aws:dynamodb:${this.region}:${this.account}:table/*`],
      }),
    );

    // Outputs
    new CfnOutput(this, 'MediaConvertRoleArn', {
      value: this.mediaConvertRole.roleArn,
      description: 'MediaConvert IAM Role ARN',
      exportName: `MediaConvertRoleArn-${props.environment}`,
    });

    new CfnOutput(this, 'VideoIngestFunctionArn', {
      value: this.videoIngestFunction.functionArn,
      description: 'Video Ingest Lambda Function ARN',
    });

    new CfnOutput(this, 'JobStatusTopicArn', {
      value: this.jobStatusTopic.topicArn,
      description: 'MediaConvert Job Status SNS Topic ARN',
    });
  }

  /**
   * Create MediaConvert Job Template (to be called after stack deployment)
   * This would typically be done via MediaConvert API or AWS CLI
   */
  private createJobTemplateMetadata(): Record<string, unknown> {
    return {
      name: 'SocialFlow-ABR-HLS-DASH',
      description: 'Adaptive bitrate streaming with HLS and DASH outputs',
      settings: {
        outputGroups: [
          {
            name: 'HLS',
            outputs: [
              { videoDescription: { codecSettings: { codec: 'H_264', h264Settings: { bitrate: 5000000, width: 1920, height: 1080 } } } },
              { videoDescription: { codecSettings: { codec: 'H_264', h264Settings: { bitrate: 3000000, width: 1280, height: 720 } } } },
              { videoDescription: { codecSettings: { codec: 'H_264', h264Settings: { bitrate: 1500000, width: 854, height: 480 } } } },
              { videoDescription: { codecSettings: { codec: 'H_264', h264Settings: { bitrate: 800000, width: 640, height: 360 } } } },
            ],
          },
        ],
      },
    };
  }
}
