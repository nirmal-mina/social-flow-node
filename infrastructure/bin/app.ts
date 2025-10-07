#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { MediaStack } from '../stacks/media-stack';
import { SearchStack } from '../stacks/search-stack';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';

const app = new cdk.App();

// Get environment from context or default to 'dev'
const environment = app.node.tryGetContext('environment') || 'dev';
const account = process.env.CDK_DEFAULT_ACCOUNT;
const region = process.env.CDK_DEFAULT_REGION || 'us-east-1';

// Common props for all stacks
const stackProps: cdk.StackProps = {
  env: {
    account,
    region,
  },
  tags: {
    Project: 'SocialFlow',
    Environment: environment,
    ManagedBy: 'CDK',
  },
};

// VPC Stack (creates VPC for private resources)
const vpcStack = new cdk.Stack(app, `SocialFlow-VPC-${environment}`, stackProps);
const vpc = new ec2.Vpc(vpcStack, 'VPC', {
  maxAzs: environment === 'production' ? 3 : 2,
  natGateways: environment === 'production' ? 2 : 1,
  subnetConfiguration: [
    {
      name: 'Public',
      subnetType: ec2.SubnetType.PUBLIC,
      cidrMask: 24,
    },
    {
      name: 'Private',
      subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      cidrMask: 24,
    },
  ],
});

// Reference existing S3 buckets created by Amplify
const uploadBucket = s3.Bucket.fromBucketName(
  vpcStack,
  'UploadBucket',
  `socialflow-uploads-${environment}`,
);

const transcodedBucket = s3.Bucket.fromBucketName(
  vpcStack,
  'TranscodedBucket',
  `socialflow-transcoded-${environment}`,
);

const thumbnailBucket = s3.Bucket.fromBucketName(
  vpcStack,
  'ThumbnailBucket',
  `socialflow-thumbnails-${environment}`,
);

// Reference existing DynamoDB table created by Amplify
const mainTable = dynamodb.Table.fromTableName(
  vpcStack,
  'MainTable',
  `SocialFlow-Main-${environment}`,
);

// Media Stack (MediaConvert, video processing)
new MediaStack(app, `SocialFlow-Media-${environment}`, {
  ...stackProps,
  uploadBucket,
  transcodedBucket,
  thumbnailBucket,
  environment,
});

// Search Stack (OpenSearch, indexing)
new SearchStack(app, `SocialFlow-Search-${environment}`, {
  ...stackProps,
  vpc,
  mainTable,
  environment,
});

// Additional stacks can be added here:
// - PersonalizationStack (Amazon Personalize)
// - MonitoringStack (CloudWatch dashboards, alarms)
// - IVSStack (Live streaming channels)

app.synth();
