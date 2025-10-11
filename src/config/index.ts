import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Configuration schemas with strict validation
const authConfigSchema = z.object({
  jwtSecret: z.string().default('test-jwt-secret-please-change-in-production'),
  jwtRefreshSecret: z.string().default('test-refresh-secret-please-change-in-production'),
  jwtAccessTokenTtl: z.number().default(900), // 15 minutes
  jwtRefreshTokenTtl: z.number().default(2592000), // 30 days
});

const cognitoConfigSchema = z.object({
  userPoolId: z.string().min(1, 'COGNITO_USER_POOL_ID is required'),
  clientId: z.string().min(1, 'COGNITO_CLIENT_ID is required'),
  identityPoolId: z.string().min(1, 'COGNITO_IDENTITY_POOL_ID is required'),
});

const dynamodbConfigSchema = z.object({
  tableMain: z.string().default('SocialFlow-Main-dev'),
  tableTimelines: z.string().default('SocialFlow-Timelines-dev'),
  gsi1Name: z.string().default('GSI1'),
  gsi2Name: z.string().default('GSI2'),
  gsi3Name: z.string().default('GSI3'),
});

const s3ConfigSchema = z.object({
  bucketUploads: z.string().min(1),
  bucketTranscoded: z.string().min(1),
  bucketThumbnails: z.string().min(1),
  bucketUserMedia: z.string().min(1),
  bucketAnalytics: z.string().min(1),
  cloudFrontDomain: z.string().optional(),
});

const mediaConvertConfigSchema = z.object({
  endpoint: z.string().url(),
  roleArn: z.string().min(1),
  queueArn: z.string().min(1),
});

const ivsConfigSchema = z.object({
  recordingConfigArn: z.string().optional(),
  defaultChannelArn: z.string().optional(),
});

const openSearchConfigSchema = z.object({
  endpoint: z.string().url(),
  username: z.string().optional(),
  password: z.string().optional(),
});

const personalizeConfigSchema = z.object({
  campaignArn: z.string().optional(),
  trackerId: z.string().optional(),
  datasetGroupArn: z.string().optional(),
});

const kinesisConfigSchema = z.object({
  streamEvents: z.string().min(1),
  streamAnalytics: z.string().optional(),
});

const redisConfigSchema = z.object({
  endpoint: z.string().min(1),
  password: z.string().optional(),
  tlsEnabled: z.boolean().default(true),
  cacheTtl: z.number().default(900),
});

const sqsConfigSchema = z.object({
  timelineQueueUrl: z.string().url(),
  mediaQueueUrl: z.string().url(),
  notificationsQueueUrl: z.string().url(),
  analyticsQueueUrl: z.string().url(),
});

const snsConfigSchema = z.object({
  userNotificationTopicArn: z.string().min(1),
  mediaEventsTopicArn: z.string().min(1),
  systemAlertsTopicArn: z.string().min(1),
});

const configSchema = z.object({
  nodeEnv: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  region: z.string().default('us-east-1'),
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  auth: authConfigSchema,
  cognito: cognitoConfigSchema,
  dynamodb: dynamodbConfigSchema,
  s3: s3ConfigSchema,
  mediaConvert: mediaConvertConfigSchema,
  ivs: ivsConfigSchema,
  openSearch: openSearchConfigSchema,
  personalize: personalizeConfigSchema,
  kinesis: kinesisConfigSchema,
  redis: redisConfigSchema,
  sqs: sqsConfigSchema,
  sns: snsConfigSchema,
  wafWebAclArn: z.string().optional(),
  sentry: z.object({
    dsn: z.string().optional(),
    environment: z.string().default('development'),
    enabled: z.boolean().default(false),
  }),
  api: z.object({
    gatewayBaseUrl: z.string().url().optional(),
    appsyncApiUrl: z.string().url().optional(),
    appsyncApiKey: z.string().optional(),
  }),
  rateLimit: z.object({
    requestsPerMinute: z.number().default(60),
    burst: z.number().default(100),
  }),
  features: z.object({
    personalizeEnabled: z.boolean().default(true),
    liveStreamingEnabled: z.boolean().default(true),
    aiModerationEnabled: z.boolean().default(true),
    searchEnabled: z.boolean().default(true),
  }),
  // Backwards compatibility shim for legacy code expecting config.aws.*
  aws: z.object({
    region: z.string().default('us-east-1'),
    accessKeyId: z.string().default('test'),
    secretAccessKey: z.string().default('test'),
    s3: z.object({
      buckets: z.object({
        media: z.string().default('socialflow-media-bucket'),
      }),
    }),
  }),
});

export type Config = z.infer<typeof configSchema>;

// Load and validate configuration
function loadConfig(): Config {
  const rawConfig = {
    nodeEnv: process.env['NODE_ENV'] as 'development' | 'staging' | 'production' | 'test',
    region: process.env['REGION'],
    logLevel: process.env['LOG_LEVEL'],
    auth: {
      jwtSecret: process.env['JWT_SECRET'],
      jwtRefreshSecret: process.env['JWT_REFRESH_SECRET'],
      jwtAccessTokenTtl: process.env['JWT_ACCESS_TOKEN_TTL'] ? Number(process.env['JWT_ACCESS_TOKEN_TTL']) : undefined,
      jwtRefreshTokenTtl: process.env['JWT_REFRESH_TOKEN_TTL'] ? Number(process.env['JWT_REFRESH_TOKEN_TTL']) : undefined,
    },
    cognito: {
      userPoolId: process.env['COGNITO_USER_POOL_ID'],
      clientId: process.env['COGNITO_CLIENT_ID'],
      identityPoolId: process.env['COGNITO_IDENTITY_POOL_ID'],
    },
    dynamodb: {
      tableMain: process.env['DYNAMODB_TABLE_MAIN'],
      tableTimelines: process.env['DYNAMODB_TABLE_TIMELINES'],
      gsi1Name: process.env['DYNAMODB_GSI1_NAME'],
      gsi2Name: process.env['DYNAMODB_GSI2_NAME'],
      gsi3Name: process.env['DYNAMODB_GSI3_NAME'],
    },
    s3: {
      bucketUploads: process.env['S3_BUCKET_UPLOADS'],
      bucketTranscoded: process.env['S3_BUCKET_TRANSCODED'],
      bucketThumbnails: process.env['S3_BUCKET_THUMBNAILS'],
      bucketUserMedia: process.env['S3_BUCKET_USER_MEDIA'],
      bucketAnalytics: process.env['S3_BUCKET_ANALYTICS'],
      cloudFrontDomain: process.env['CLOUDFRONT_DOMAIN'],
    },
    mediaConvert: {
      endpoint: process.env['MEDIACONVERT_ENDPOINT'],
      roleArn: process.env['MEDIACONVERT_ROLE_ARN'],
      queueArn: process.env['MEDIACONVERT_QUEUE_ARN'],
    },
    ivs: {
      recordingConfigArn: process.env['IVS_RECORDING_CONFIG_ARN'],
      defaultChannelArn: process.env['IVS_DEFAULT_CHANNEL_ARN'],
    },
    openSearch: {
      endpoint: process.env['OPENSEARCH_ENDPOINT'],
      username: process.env['OPENSEARCH_USERNAME'],
      password: process.env['OPENSEARCH_PASSWORD'],
    },
    personalize: {
      campaignArn: process.env['PERSONALIZE_CAMPAIGN_ARN'],
      trackerId: process.env['PERSONALIZE_TRACKER_ID'],
      datasetGroupArn: process.env['PERSONALIZE_DATASET_GROUP_ARN'],
    },
    kinesis: {
      streamEvents: process.env['KINESIS_STREAM_EVENTS'],
      streamAnalytics: process.env['KINESIS_STREAM_ANALYTICS'],
    },
    redis: {
      endpoint: process.env['REDIS_ENDPOINT'],
      password: process.env['REDIS_PASSWORD'],
      tlsEnabled: process.env['REDIS_TLS_ENABLED'] === 'true',
      cacheTtl: Number(process.env['REDIS_CACHE_TTL']) || 900,
    },
    sqs: {
      timelineQueueUrl: process.env['SQS_TIMELINE_QUEUE_URL'],
      mediaQueueUrl: process.env['SQS_MEDIA_QUEUE_URL'],
      notificationsQueueUrl: process.env['SQS_NOTIFICATIONS_QUEUE_URL'],
      analyticsQueueUrl: process.env['SQS_ANALYTICS_QUEUE_URL'],
    },
    sns: {
      userNotificationTopicArn: process.env['SNS_USER_NOTIFICATION_TOPIC_ARN'],
      mediaEventsTopicArn: process.env['SNS_MEDIA_EVENTS_TOPIC_ARN'],
      systemAlertsTopicArn: process.env['SNS_SYSTEM_ALERTS_TOPIC_ARN'],
    },
    wafWebAclArn: process.env['WAF_WEB_ACL_ARN'],
    sentry: {
      dsn: process.env['SENTRY_DSN'],
      environment: process.env['SENTRY_ENVIRONMENT'],
      enabled: process.env['SENTRY_ENABLED'] === 'true',
    },
    api: {
      gatewayBaseUrl: process.env['API_GATEWAY_BASE_URL'],
      appsyncApiUrl: process.env['APPSYNC_API_URL'],
      appsyncApiKey: process.env['APPSYNC_API_KEY'],
    },
    rateLimit: {
      requestsPerMinute: Number(process.env['RATE_LIMIT_REQUESTS_PER_MINUTE']) || 60,
      burst: Number(process.env['RATE_LIMIT_BURST']) || 100,
    },
    features: {
      personalizeEnabled: process.env['FEATURE_PERSONALIZE_ENABLED'] !== 'false',
      liveStreamingEnabled: process.env['FEATURE_LIVE_STREAMING_ENABLED'] !== 'false',
      aiModerationEnabled: process.env['FEATURE_AI_MODERATION_ENABLED'] !== 'false',
      searchEnabled: process.env['FEATURE_SEARCH_ENABLED'] !== 'false',
    },
    aws: {
      region: process.env['AWS_REGION'] || 'us-east-1',
      accessKeyId: process.env['AWS_ACCESS_KEY_ID'] || 'test',
      secretAccessKey: process.env['AWS_SECRET_ACCESS_KEY'] || 'test',
      s3: {
        buckets: {
          media: process.env['S3_MEDIA_BUCKET'] || 'socialflow-media-bucket',
        },
      },
    },
  };

  return configSchema.parse(rawConfig);
}

export const config = loadConfig();

// Backwards compatibility: some modules expect config.dynamodb.tables.main
// Provide convenience alias
export const compat = {
  dynamodb: {
    tables: {
      main: config.dynamodb.tableMain,
      timelines: config.dynamodb.tableTimelines,
      gsi1: config.dynamodb.gsi1Name,
      gsi2: config.dynamodb.gsi2Name,
      gsi3: config.dynamodb.gsi3Name,
    },
  },
};

// Also expose `config.dynamodb.tables` directly for legacy consumers
(config as any).dynamodb = {
  ...config.dynamodb,
  tables: {
    main: config.dynamodb.tableMain,
    timelines: config.dynamodb.tableTimelines,
    gsi1: config.dynamodb.gsi1Name,
    gsi2: config.dynamodb.gsi2Name,
    gsi3: config.dynamodb.gsi3Name,
  },
};
