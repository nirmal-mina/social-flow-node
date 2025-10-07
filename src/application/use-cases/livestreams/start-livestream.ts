/**
 * Start Livestream Use Case
 * Creates AWS MediaLive channel and input for RTMP streaming
 */

import { v4 as uuidv4 } from 'uuid';
import {
  MediaLiveClient,
  CreateChannelCommand,
  CreateInputCommand,
  StartChannelCommand,
  type InputType,
  type ChannelState,
} from '@aws-sdk/client-medialive';
import { logger } from '@observability/logger.js';
import { ValidationError, ForbiddenError } from '@utils/errors.js';
import type { LivestreamRepository } from '@domain/repositories/index.js';
import type { Livestream } from '@domain/entities/livestream.js';

export interface StartLivestreamParams {
  userId: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  category?: string;
  tags?: string[];
  isPrivate?: boolean;
  allowedViewers?: string[];
}

export interface StartLivestreamResult {
  livestreamId: string;
  channelId: string;
  inputId: string;
  rtmpEndpoints: Array<{
    url: string;
    streamKey: string;
  }>;
  hlsPlaybackUrl: string;
  status: 'starting' | 'idle';
}

/**
 * Start Livestream Use Case
 */
export class StartLivestreamUseCase {
  private readonly mediaLive: MediaLiveClient;
  private readonly livestreamRepository: LivestreamRepository;
  private readonly outputBucket: string;
  private readonly cloudfrontDomain: string;
  private readonly roleArn: string;

  constructor(
    livestreamRepository: LivestreamRepository,
    awsRegion: string,
    outputBucket: string,
    cloudfrontDomain: string,
    roleArn: string,
  ) {
    this.livestreamRepository = livestreamRepository;
    this.outputBucket = outputBucket;
    this.cloudfrontDomain = cloudfrontDomain;
    this.roleArn = roleArn;

    this.mediaLive = new MediaLiveClient({ region: awsRegion });
  }

  async execute(params: StartLivestreamParams): Promise<StartLivestreamResult> {
    const {
      userId,
      title,
      description = '',
      thumbnailUrl,
      category,
      tags = [],
      isPrivate = false,
      allowedViewers = [],
    } = params;

    // Validate title
    if (!title || title.trim().length === 0) {
      throw new ValidationError('Livestream title is required');
    }

    if (title.length > 100) {
      throw new ValidationError('Title must be 100 characters or less');
    }

    // Check if user has active livestream
    const activeStreams = await this.livestreamRepository.findActiveByUserId(userId);
    if (activeStreams.length > 0) {
      throw new ForbiddenError('User already has an active livestream');
    }

    // Generate IDs
    const livestreamId = uuidv4();
    const streamName = `livestream-${userId}-${Date.now()}`;

    try {
      // 1. Create MediaLive Input (RTMP)
      const input = await this.createMediaLiveInput(streamName);

      // 2. Create MediaLive Channel
      const channel = await this.createMediaLiveChannel(
        streamName,
        input.inputId,
        userId,
        livestreamId,
      );

      // 3. Start Channel
      await this.startMediaLiveChannel(channel.channelId);

      // 4. Build HLS playback URL
      const hlsPlaybackUrl = `https://${this.cloudfrontDomain}/livestreams/${userId}/${livestreamId}/index.m3u8`;

      // 5. Create livestream entity
      const livestream: Partial<Livestream> = {
        id: livestreamId,
        streamerId: userId,
        title,
        description,
        thumbnailUrl,
        category,
        tags,
        status: 'idle',
        visibility: isPrivate ? 'private' : 'public',
        allowedViewers: isPrivate ? allowedViewers : [],
        channelArn: channel.channelArn,
        inputId: input.inputId,
        hlsPlaybackUrl,
        rtmpEndpoints: input.rtmpEndpoints,
        viewerCount: 0,
        peakViewerCount: 0,
        startedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await this.livestreamRepository.create(livestream as Livestream);

      logger.info(
        { livestreamId, userId, channelId: channel.channelId },
        'Livestream started successfully',
      );

      return {
        livestreamId,
        channelId: channel.channelId,
        inputId: input.inputId,
        rtmpEndpoints: input.rtmpEndpoints,
        hlsPlaybackUrl,
        status: 'starting',
      };
    } catch (error) {
      logger.error({ error, userId, livestreamId }, 'Failed to start livestream');
      throw error;
    }
  }

  /**
   * Create MediaLive Input for RTMP ingest
   */
  private async createMediaLiveInput(name: string): Promise<{
    inputId: string;
    rtmpEndpoints: Array<{ url: string; streamKey: string }>;
  }> {
    const response = await this.mediaLive.send(
      new CreateInputCommand({
        Name: name,
        Type: 'RTMP_PUSH' as InputType,
        InputSecurityGroups: [process.env.MEDIALIVE_INPUT_SECURITY_GROUP_ID || ''],
        Destinations: [
          { StreamName: `${name}/primary` },
          { StreamName: `${name}/backup` },
        ],
      }),
    );

    const input = response.Input;
    if (!input || !input.Id || !input.Destinations) {
      throw new Error('Failed to create MediaLive input');
    }

    // Extract RTMP endpoints
    const rtmpEndpoints = input.Destinations.map(dest => ({
      url: dest.Url || '',
      streamKey: dest.Url?.split('/').pop() || '',
    }));

    return {
      inputId: input.Id,
      rtmpEndpoints,
    };
  }

  /**
   * Create MediaLive Channel with adaptive bitrate outputs
   */
  private async createMediaLiveChannel(
    name: string,
    inputId: string,
    userId: string,
    livestreamId: string,
  ): Promise<{ channelId: string; channelArn: string }> {
    const outputPath = `s3://${this.outputBucket}/livestreams/${userId}/${livestreamId}/`;

    const response = await this.mediaLive.send(
      new CreateChannelCommand({
        Name: name,
        RoleArn: this.roleArn,
        InputAttachments: [
          {
            InputId: inputId,
            InputAttachmentName: 'primary-input',
          },
        ],
        Destinations: [
          {
            Id: 'hls-destination',
            Settings: [
              {
                Url: outputPath,
              },
            ],
          },
        ],
        EncoderSettings: {
          TimecodeConfig: {
            Source: 'EMBEDDED',
          },
          AudioDescriptions: [
            {
              AudioSelectorName: 'default',
              CodecSettings: {
                AacSettings: {
                  Bitrate: 96000,
                  CodingMode: 'CODING_MODE_2_0',
                  SampleRate: 48000,
                },
              },
              Name: 'audio_1',
            },
          ],
          VideoDescriptions: [
            {
              Name: 'video_1080p',
              CodecSettings: {
                H264Settings: {
                  Bitrate: 5000000,
                  FramerateControl: 'SPECIFIED',
                  FramerateNumerator: 30,
                  FramerateDenominator: 1,
                  GopSize: 2,
                  GopSizeUnits: 'SECONDS',
                  Profile: 'HIGH',
                  Level: 'H264_LEVEL_4_1',
                },
              },
              Width: 1920,
              Height: 1080,
            },
            {
              Name: 'video_720p',
              CodecSettings: {
                H264Settings: {
                  Bitrate: 2800000,
                  FramerateControl: 'SPECIFIED',
                  FramerateNumerator: 30,
                  FramerateDenominator: 1,
                  GopSize: 2,
                  GopSizeUnits: 'SECONDS',
                  Profile: 'HIGH',
                  Level: 'H264_LEVEL_4_1',
                },
              },
              Width: 1280,
              Height: 720,
            },
            {
              Name: 'video_480p',
              CodecSettings: {
                H264Settings: {
                  Bitrate: 1400000,
                  FramerateControl: 'SPECIFIED',
                  FramerateNumerator: 30,
                  FramerateDenominator: 1,
                  GopSize: 2,
                  GopSizeUnits: 'SECONDS',
                  Profile: 'MAIN',
                  Level: 'H264_LEVEL_3_1',
                },
              },
              Width: 854,
              Height: 480,
            },
          ],
          OutputGroups: [
            {
              Name: 'HLS',
              OutputGroupSettings: {
                HlsGroupSettings: {
                  Destination: {
                    DestinationRefId: 'hls-destination',
                  },
                  HlsCdnSettings: {
                    HlsBasicPutSettings: {
                      ConnectionRetryInterval: 1,
                      NumRetries: 10,
                    },
                  },
                  SegmentLength: 6,
                  ManifestDurationFormat: 'FLOATING_POINT',
                  Mode: 'LIVE',
                  TsFileMode: 'SEGMENTED_FILES',
                },
              },
              Outputs: [
                {
                  OutputName: '1080p',
                  VideoDescriptionName: 'video_1080p',
                  AudioDescriptionNames: ['audio_1'],
                  OutputSettings: {
                    HlsOutputSettings: {
                      NameModifier: '_1080p',
                      HlsSettings: {
                        StandardHlsSettings: {
                          M3u8Settings: {},
                        },
                      },
                    },
                  },
                },
                {
                  OutputName: '720p',
                  VideoDescriptionName: 'video_720p',
                  AudioDescriptionNames: ['audio_1'],
                  OutputSettings: {
                    HlsOutputSettings: {
                      NameModifier: '_720p',
                      HlsSettings: {
                        StandardHlsSettings: {
                          M3u8Settings: {},
                        },
                      },
                    },
                  },
                },
                {
                  OutputName: '480p',
                  VideoDescriptionName: 'video_480p',
                  AudioDescriptionNames: ['audio_1'],
                  OutputSettings: {
                    HlsOutputSettings: {
                      NameModifier: '_480p',
                      HlsSettings: {
                        StandardHlsSettings: {
                          M3u8Settings: {},
                        },
                      },
                    },
                  },
                },
              ],
            },
          ],
        },
        ChannelClass: 'SINGLE_PIPELINE',
      }),
    );

    const channel = response.Channel;
    if (!channel || !channel.Id || !channel.Arn) {
      throw new Error('Failed to create MediaLive channel');
    }

    return {
      channelId: channel.Id,
      channelArn: channel.Arn,
    };
  }

  /**
   * Start MediaLive Channel
   */
  private async startMediaLiveChannel(channelId: string): Promise<void> {
    await this.mediaLive.send(
      new StartChannelCommand({
        ChannelId: channelId,
      }),
    );

    logger.info({ channelId }, 'MediaLive channel started');
  }
}
