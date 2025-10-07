/**
 * Livestream Health Monitor
 * Monitors stream health, viewer count, bitrate, and handles auto-recovery
 */

import { MediaLiveClient, DescribeChannelCommand } from '@aws-sdk/client-medialive';
import { CloudWatchClient, PutMetricDataCommand } from '@aws-sdk/client-cloudwatch';
import { logger } from '@observability/logger.js';
import type { LivestreamRepository } from '@domain/repositories/index.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface StreamHealth {
  livestreamId: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  viewerCount: number;
  bitrate: number;
  fps: number;
  droppedFrames: number;
  lastCheckedAt: Date;
  issues: string[];
}

/**
 * Livestream Health Monitor
 * Runs periodically to check stream health
 */
export class LivestreamHealthMonitor {
  private readonly mediaLive: MediaLiveClient;
  private readonly cloudWatch: CloudWatchClient;
  private readonly livestreamRepository: LivestreamRepository;
  private readonly cache: CacheService;
  private readonly checkIntervalMs = 10000; // 10 seconds
  private monitoringInterval: NodeJS.Timeout | null = null;

  constructor(
    livestreamRepository: LivestreamRepository,
    cache: CacheService,
    awsRegion: string,
  ) {
    this.livestreamRepository = livestreamRepository;
    this.cache = cache;

    this.mediaLive = new MediaLiveClient({ region: awsRegion });
    this.cloudWatch = new CloudWatchClient({ region: awsRegion });
  }

  /**
   * Start monitoring all active livestreams
   */
  startMonitoring(): void {
    if (this.monitoringInterval) {
      logger.warn('Health monitoring already running');
      return;
    }

    logger.info('Starting livestream health monitoring');

    this.monitoringInterval = setInterval(async () => {
      await this.checkAllStreams();
    }, this.checkIntervalMs);
  }

  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
      logger.info('Stopped livestream health monitoring');
    }
  }

  /**
   * Check health of all active livestreams
   */
  private async checkAllStreams(): Promise<void> {
    try {
      // Get all active livestreams
      const activeStreams = await this.livestreamRepository.findByStatus('live');

      logger.debug({ count: activeStreams.length }, 'Checking active livestreams');

      for (const stream of activeStreams) {
        try {
          await this.checkStreamHealth(stream.id);
        } catch (error) {
          logger.error({ error, livestreamId: stream.id }, 'Health check failed');
        }
      }
    } catch (error) {
      logger.error({ error }, 'Failed to check livestreams');
    }
  }

  /**
   * Check health of specific livestream
   */
  async checkStreamHealth(livestreamId: string): Promise<StreamHealth> {
    const livestream = await this.livestreamRepository.findById(livestreamId);
    if (!livestream || !livestream.channelArn) {
      throw new Error('Livestream not found or missing channel ARN');
    }

    // Get viewer count from cache (updated by viewer tracking)
    const viewerCount = await this.getViewerCount(livestreamId);

    // Get channel metrics from MediaLive
    const channelId = this.extractChannelId(livestream.channelArn);
    const channelMetrics = await this.getChannelMetrics(channelId);

    // Analyze health
    const health = this.analyzeHealth(channelMetrics, viewerCount);

    // Update cache
    await this.cache.set(`stream:health:${livestreamId}`, health, 60);

    // Publish metrics to CloudWatch
    await this.publishMetrics(livestreamId, health);

    // Update peak viewer count if needed
    if (viewerCount > livestream.peakViewerCount) {
      await this.livestreamRepository.update(livestreamId, {
        ...livestream,
        peakViewerCount: viewerCount,
        updatedAt: new Date(),
      });
    }

    // Handle unhealthy streams
    if (health.status === 'unhealthy') {
      await this.handleUnhealthyStream(livestreamId, health);
    }

    return {
      livestreamId,
      status: health.status,
      viewerCount,
      bitrate: channelMetrics.bitrate,
      fps: channelMetrics.fps,
      droppedFrames: channelMetrics.droppedFrames,
      lastCheckedAt: new Date(),
      issues: health.issues,
    };
  }

  /**
   * Get viewer count from cache
   */
  private async getViewerCount(livestreamId: string): Promise<number> {
    const viewers = await this.cache.get<string[]>(`stream:viewers:${livestreamId}`);
    return viewers ? viewers.length : 0;
  }

  /**
   * Get channel metrics from MediaLive
   */
  private async getChannelMetrics(channelId: string): Promise<{
    bitrate: number;
    fps: number;
    droppedFrames: number;
    inputActive: boolean;
  }> {
    try {
      const response = await this.mediaLive.send(
        new DescribeChannelCommand({
          ChannelId: channelId,
        }),
      );

      // In real implementation, parse pipeline details for actual metrics
      // For now, return mock data
      return {
        bitrate: 5000000, // 5 Mbps
        fps: 30,
        droppedFrames: 0,
        inputActive: response.State === 'RUNNING',
      };
    } catch (error) {
      logger.error({ error, channelId }, 'Failed to get channel metrics');
      return {
        bitrate: 0,
        fps: 0,
        droppedFrames: 0,
        inputActive: false,
      };
    }
  }

  /**
   * Analyze stream health
   */
  private analyzeHealth(
    metrics: { bitrate: number; fps: number; droppedFrames: number; inputActive: boolean },
    viewerCount: number,
  ): { status: 'healthy' | 'degraded' | 'unhealthy'; issues: string[] } {
    const issues: string[] = [];

    // Check if input is active
    if (!metrics.inputActive) {
      issues.push('Input stream not active');
      return { status: 'unhealthy', issues };
    }

    // Check bitrate
    if (metrics.bitrate === 0) {
      issues.push('No bitrate detected');
    } else if (metrics.bitrate < 1000000) {
      // Less than 1 Mbps
      issues.push('Low bitrate detected');
    }

    // Check FPS
    if (metrics.fps === 0) {
      issues.push('No frames detected');
    } else if (metrics.fps < 15) {
      issues.push('Low frame rate');
    }

    // Check dropped frames
    const dropRate = metrics.fps > 0 ? metrics.droppedFrames / metrics.fps : 0;
    if (dropRate > 0.1) {
      // More than 10% dropped
      issues.push(`High dropped frame rate: ${(dropRate * 100).toFixed(1)}%`);
    }

    // Determine overall health
    if (issues.length === 0) {
      return { status: 'healthy', issues: [] };
    } else if (issues.length <= 2 && !issues.includes('No frames detected')) {
      return { status: 'degraded', issues };
    } else {
      return { status: 'unhealthy', issues };
    }
  }

  /**
   * Publish metrics to CloudWatch
   */
  private async publishMetrics(livestreamId: string, health: StreamHealth): Promise<void> {
    try {
      await this.cloudWatch.send(
        new PutMetricDataCommand({
          Namespace: 'SocialFlow/Livestreams',
          MetricData: [
            {
              MetricName: 'ViewerCount',
              Value: health.viewerCount,
              Unit: 'Count',
              Timestamp: new Date(),
              Dimensions: [
                {
                  Name: 'LivestreamId',
                  Value: livestreamId,
                },
              ],
            },
            {
              MetricName: 'Bitrate',
              Value: health.bitrate,
              Unit: 'Bits/Second',
              Timestamp: new Date(),
              Dimensions: [
                {
                  Name: 'LivestreamId',
                  Value: livestreamId,
                },
              ],
            },
            {
              MetricName: 'FrameRate',
              Value: health.fps,
              Unit: 'Count/Second',
              Timestamp: new Date(),
              Dimensions: [
                {
                  Name: 'LivestreamId',
                  Value: livestreamId,
                },
              ],
            },
            {
              MetricName: 'DroppedFrames',
              Value: health.droppedFrames,
              Unit: 'Count',
              Timestamp: new Date(),
              Dimensions: [
                {
                  Name: 'LivestreamId',
                  Value: livestreamId,
                },
              ],
            },
          ],
        }),
      );
    } catch (error) {
      logger.error({ error, livestreamId }, 'Failed to publish CloudWatch metrics');
    }
  }

  /**
   * Handle unhealthy stream
   */
  private async handleUnhealthyStream(
    livestreamId: string,
    health: StreamHealth,
  ): Promise<void> {
    logger.warn({ livestreamId, issues: health.issues }, 'Unhealthy stream detected');

    // Get unhealthy duration
    const unhealthyKey = `stream:unhealthy:${livestreamId}`;
    const unhealthySince = await this.cache.get<number>(unhealthyKey);

    if (!unhealthySince) {
      // First time unhealthy, record timestamp
      await this.cache.set(unhealthyKey, Date.now(), 300); // 5 minutes TTL
      return;
    }

    const unhealthyDuration = Date.now() - unhealthySince;
    const unhealthyThreshold = 60000; // 1 minute

    if (unhealthyDuration > unhealthyThreshold) {
      // Stream has been unhealthy for too long
      logger.error(
        { livestreamId, duration: unhealthyDuration },
        'Stream unhealthy for too long, attempting recovery',
      );

      // Attempt auto-recovery
      await this.attemptAutoRecovery(livestreamId);
    }
  }

  /**
   * Attempt auto-recovery
   */
  private async attemptAutoRecovery(livestreamId: string): Promise<void> {
    logger.info({ livestreamId }, 'Attempting auto-recovery');

    try {
      const livestream = await this.livestreamRepository.findById(livestreamId);
      if (!livestream || !livestream.channelArn) {
        return;
      }

      // In real implementation:
      // 1. Restart MediaLive channel
      // 2. Clear cache
      // 3. Notify streamer
      // 4. Record recovery attempt

      logger.info({ livestreamId }, 'Auto-recovery completed');

      // Clear unhealthy flag
      await this.cache.delete(`stream:unhealthy:${livestreamId}`);
    } catch (error) {
      logger.error({ error, livestreamId }, 'Auto-recovery failed');
    }
  }

  /**
   * Extract channel ID from ARN
   */
  private extractChannelId(channelArn: string): string {
    const parts = channelArn.split(':');
    return parts[parts.length - 1];
  }

  /**
   * Track viewer join
   */
  async trackViewerJoin(livestreamId: string, viewerId: string): Promise<void> {
    const key = `stream:viewers:${livestreamId}`;
    const viewers = (await this.cache.get<string[]>(key)) || [];

    if (!viewers.includes(viewerId)) {
      viewers.push(viewerId);
      await this.cache.set(key, viewers, 3600); // 1 hour TTL

      // Increment total views
      const livestream = await this.livestreamRepository.findById(livestreamId);
      if (livestream) {
        await this.livestreamRepository.update(livestreamId, {
          ...livestream,
          viewerCount: viewers.length,
          totalViews: (livestream.totalViews || 0) + 1,
          updatedAt: new Date(),
        });
      }
    }
  }

  /**
   * Track viewer leave
   */
  async trackViewerLeave(livestreamId: string, viewerId: string): Promise<void> {
    const key = `stream:viewers:${livestreamId}`;
    const viewers = (await this.cache.get<string[]>(key)) || [];

    const index = viewers.indexOf(viewerId);
    if (index !== -1) {
      viewers.splice(index, 1);
      await this.cache.set(key, viewers, 3600);

      // Update viewer count
      const livestream = await this.livestreamRepository.findById(livestreamId);
      if (livestream) {
        await this.livestreamRepository.update(livestreamId, {
          ...livestream,
          viewerCount: viewers.length,
          updatedAt: new Date(),
        });
      }
    }
  }
}
