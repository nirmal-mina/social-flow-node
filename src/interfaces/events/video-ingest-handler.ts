import type { S3Event, S3Handler, EventBridgeEvent } from 'aws-lambda';
import { MediaConvertClient, CreateJobCommand, GetJobCommand } from '@aws-sdk/client-mediaconvert';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

import { logger } from '@observability/logger.js';
import { metricsService } from '@observability/metrics.js';
import { nanoid } from 'nanoid';

const mediaConvertClient = new MediaConvertClient({ region: process.env['REGION'] });
const snsClient = new SNSClient({ region: process.env['REGION'] });

/**
 * Lambda handler for video ingest
 * Triggered by S3 upload events, creates MediaConvert transcoding jobs
 */
export const handler: S3Handler = async (event: S3Event) => {
  logger.info({ recordCount: event.Records.length }, 'Processing S3 upload events');

  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    logger.info({ bucket, key }, 'Processing video upload');

    try {
      // Create MediaConvert job
      const jobId = await createTranscodingJob(bucket, key);

      await metricsService.recordVideoJobStatus('PROCESSING');
      logger.info({ bucket, key, jobId }, 'Created MediaConvert job');

      // Publish notification
      await publishJobCreatedNotification(jobId, key);
    } catch (error) {
      logger.error({ error, bucket, key }, 'Failed to create MediaConvert job');
      await metricsService.recordVideoJobStatus('FAILED');
      await metricsService.recordError('VideoIngest', 'CreateJob');
    }
  }
};

/**
 * Create MediaConvert transcoding job with multiple quality outputs
 */
async function createTranscodingJob(sourceBucket: string, sourceKey: string): Promise<string> {
  const jobId = nanoid();
  const outputKeyPrefix = `transcoded/${jobId}/`;

  const response = await mediaConvertClient.send(
    new CreateJobCommand({
      Role: process.env['MEDIACONVERT_ROLE_ARN'],
      Settings: {
        Inputs: [
          {
            FileInput: `s3://${sourceBucket}/${sourceKey}`,
            AudioSelectors: {
              'Audio Selector 1': {
                DefaultSelection: 'DEFAULT',
              },
            },
          },
        ],
        OutputGroups: [
          // HLS Output Group
          {
            Name: 'HLS',
            OutputGroupSettings: {
              Type: 'HLS_GROUP_SETTINGS',
              HlsGroupSettings: {
                Destination: `s3://${process.env['TRANSCODED_BUCKET']}/${outputKeyPrefix}hls/`,
                SegmentLength: 6,
                MinSegmentLength: 0,
              },
            },
            Outputs: [
              createOutput('1080p', 5_000_000, 1920, 1080),
              createOutput('720p', 3_000_000, 1280, 720),
              createOutput('480p', 1_500_000, 854, 480),
              createOutput('360p', 800_000, 640, 360),
              createOutput('240p', 400_000, 426, 240),
            ],
          },
          // Thumbnail Output
          {
            Name: 'Thumbnails',
            OutputGroupSettings: {
              Type: 'FILE_GROUP_SETTINGS',
              FileGroupSettings: {
                Destination: `s3://${process.env['THUMBNAIL_BUCKET']}/${jobId}/`,
              },
            },
            Outputs: [
              {
                Extension: 'jpg',
                VideoDescription: {
                  Width: 1280,
                  Height: 720,
                  CodecSettings: {
                    Codec: 'FRAME_CAPTURE',
                    FrameCaptureSettings: {
                      FramerateNumerator: 1,
                      FramerateDenominator: 10,
                      MaxCaptures: 5,
                      Quality: 80,
                    },
                  },
                },
              },
            ],
          },
        ],
      },
      UserMetadata: {
        sourceBucket,
        sourceKey,
        jobId,
      },
    }),
  );

  return response.Job?.Id || jobId;
}

/**
 * Helper to create output settings for different qualities
 */
function createOutput(quality: string, bitrate: number, width: number, height: number): Record<string, unknown> {
  return {
    NameModifier: `_${quality}`,
    VideoDescription: {
      Width: width,
      Height: height,
      CodecSettings: {
        Codec: 'H_264',
        H264Settings: {
          Bitrate: bitrate,
          RateControlMode: 'CBR',
          CodecProfile: 'MAIN',
          CodecLevel: 'AUTO',
          GopSize: 2.0,
          GopSizeUnits: 'SECONDS',
        },
      },
    },
    AudioDescriptions: [
      {
        CodecSettings: {
          Codec: 'AAC',
          AacSettings: {
            Bitrate: 128_000,
            CodingMode: 'CODING_MODE_2_0',
            SampleRate: 48_000,
          },
        },
      },
    ],
  };
}

/**
 * Publish SNS notification for job creation
 */
async function publishJobCreatedNotification(jobId: string, sourceKey: string): Promise<void> {
  await snsClient.send(
    new PublishCommand({
      TopicArn: process.env['JOB_STATUS_TOPIC_ARN'],
      Subject: 'MediaConvert Job Created',
      Message: JSON.stringify({
        jobId,
        sourceKey,
        status: 'CREATED',
        timestamp: new Date().toISOString(),
      }),
    }),
  );
}
