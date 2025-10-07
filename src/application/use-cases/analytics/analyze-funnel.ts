/**
 * Analyze Funnel Use Case
 * 
 * Performs funnel analysis to track user progression through defined steps.
 * Identifies conversion rates and drop-off points in user journeys.
 * 
 * Common funnels:
 * - Signup funnel: visit → signup → verify → first post
 * - Content funnel: view post → like → comment → share
 * - Monetization funnel: trial signup → usage → subscribe → payment
 * - Video funnel: upload → transcode → publish → views
 * 
 * Use cases:
 * - Identify bottlenecks in user flows
 * - Optimize conversion rates
 * - A/B testing analysis
 * - Feature adoption tracking
 */

import { AnalyticsService, TimeRange } from '../../services/analytics-service';
import {
  FunnelAnalysis,
  FunnelStep,
  EventName,
} from '../../../domain/entities/analytics-event';
import { CacheService } from '../../../domain/services/cache-service';
import { logger } from '../../../observability/logger';
import { metrics } from '../../../observability/metrics';

export interface AnalyzeFunnelRequest {
  funnelName: string;
  steps: FunnelStep[];
  range: TimeRange;
  platform?: string;
  country?: string;
}

export interface AnalyzeFunnelResponse {
  funnel: FunnelAnalysis;
  insights: {
    totalEntries: number;
    totalCompletions: number;
    overallConversionRate: number;
    biggestDropoff: {
      fromStep: string;
      toStep: string;
      dropoffRate: number;
    };
  };
  cacheHit: boolean;
}

/**
 * Predefined funnels for common use cases
 */
export const PREDEFINED_FUNNELS = {
  signup: {
    name: 'User Signup Funnel',
    steps: [
      { name: 'Visited Site', eventName: 'page.viewed' as EventName, order: 1 },
      { name: 'Signed Up', eventName: 'user.signup' as EventName, order: 2 },
      { name: 'Email Verified', eventName: 'user.email_verified' as EventName, order: 3 },
      { name: 'First Post', eventName: 'post.created' as EventName, order: 4 },
    ],
  },
  content: {
    name: 'Content Engagement Funnel',
    steps: [
      { name: 'Post Viewed', eventName: 'post.viewed' as EventName, order: 1 },
      { name: 'Post Liked', eventName: 'post.liked' as EventName, order: 2 },
      { name: 'Comment Added', eventName: 'comment.created' as EventName, order: 3 },
      { name: 'Post Shared', eventName: 'post.shared' as EventName, order: 4 },
    ],
  },
  monetization: {
    name: 'Subscription Funnel',
    steps: [
      { name: 'Signed Up', eventName: 'user.signup' as EventName, order: 1 },
      { name: 'Created Post', eventName: 'post.created' as EventName, order: 2 },
      { name: 'Started Subscription', eventName: 'subscription.started' as EventName, order: 3 },
      { name: 'Payment Completed', eventName: 'payment.completed' as EventName, order: 4 },
    ],
  },
  video: {
    name: 'Video Upload Funnel',
    steps: [
      { name: 'Video Uploaded', eventName: 'video.uploaded' as EventName, order: 1 },
      { name: 'Transcoding Completed', eventName: 'video.transcoding_completed' as EventName, order: 2 },
      { name: 'Video Watched', eventName: 'video.watched' as EventName, order: 3 },
      { name: 'Watch Completed', eventName: 'video.watch_completed' as EventName, order: 4 },
    ],
  },
};

export class AnalyzeFunnelUseCase {
  constructor(
    private analyticsService: AnalyticsService,
    private cacheService: CacheService
  ) {}

  async execute(
    request: AnalyzeFunnelRequest
  ): Promise<AnalyzeFunnelResponse> {
    const startTime = Date.now();

    try {
      logger.info('Analyzing funnel', { request });

      // Validate request
      this.validateRequest(request);

      // Check cache
      const cacheKey = this.getCacheKey(request);
      const cached = await this.cacheService.get<FunnelAnalysis>(cacheKey);

      if (cached) {
        logger.debug('Funnel analysis cache hit', { cacheKey });
        
        const insights = this.calculateInsights(cached);
        
        return {
          funnel: cached,
          insights,
          cacheHit: true,
        };
      }

      // Perform funnel analysis
      const funnel = await this.analyticsService.analyzeFunnel(
        request.steps,
        request.range,
        {
          platform: request.platform,
          country: request.country,
        }
      );

      // Calculate insights
      const insights = this.calculateInsights(funnel);

      // Cache the results
      await this.cacheService.set(cacheKey, funnel, 1800); // 30 minutes

      const duration = Date.now() - startTime;

      metrics.histogram('funnel_analysis.duration', duration, {
        funnel_name: request.funnelName,
      });

      logger.info('Funnel analysis completed', {
        duration,
        funnelName: request.funnelName,
        steps: request.steps.length,
        overallConversionRate: insights.overallConversionRate,
        cacheHit: false,
      });

      return {
        funnel,
        insights,
        cacheHit: false,
      };
    } catch (error) {
      metrics.increment('funnel_analysis.error', {
        funnel_name: request.funnelName,
      });

      logger.error('Failed to analyze funnel', {
        error,
        request,
      });

      throw error;
    }
  }

  /**
   * Validate request parameters
   */
  private validateRequest(request: AnalyzeFunnelRequest): void {
    if (request.steps.length < 2) {
      throw new Error('Funnel must have at least 2 steps');
    }

    if (request.steps.length > 10) {
      throw new Error('Funnel cannot have more than 10 steps');
    }

    // Validate step order
    const orders = request.steps.map(s => s.order).sort((a, b) => a - b);
    const expectedOrders = Array.from({ length: request.steps.length }, (_, i) => i + 1);
    
    if (JSON.stringify(orders) !== JSON.stringify(expectedOrders)) {
      throw new Error('Step orders must be sequential starting from 1');
    }

    // Validate time range
    if (request.range.start >= request.range.end) {
      throw new Error('Start time must be before end time');
    }
  }

  /**
   * Calculate insights from funnel results
   */
  private calculateInsights(funnel: FunnelAnalysis): any {
    const results = funnel.results;
    
    if (results.length === 0) {
      return {
        totalEntries: 0,
        totalCompletions: 0,
        overallConversionRate: 0,
        biggestDropoff: null,
      };
    }

    const totalEntries = results[0].users;
    const totalCompletions = results[results.length - 1].users;
    const overallConversionRate =
      totalEntries > 0 ? (totalCompletions / totalEntries) * 100 : 0;

    // Find biggest drop-off
    let biggestDropoff = {
      fromStep: '',
      toStep: '',
      dropoffRate: 0,
    };

    for (let i = 1; i < results.length; i++) {
      const dropoffRate = results[i].dropoffRate;
      
      if (dropoffRate > biggestDropoff.dropoffRate) {
        biggestDropoff = {
          fromStep: results[i - 1].step.name,
          toStep: results[i].step.name,
          dropoffRate,
        };
      }
    }

    return {
      totalEntries,
      totalCompletions,
      overallConversionRate: Math.round(overallConversionRate * 100) / 100,
      biggestDropoff:
        biggestDropoff.dropoffRate > 0 ? biggestDropoff : null,
    };
  }

  /**
   * Get cache key
   */
  private getCacheKey(request: AnalyzeFunnelRequest): string {
    const parts = [
      'funnel',
      request.funnelName,
      request.range.start.toISOString(),
      request.range.end.toISOString(),
    ];

    if (request.platform) {
      parts.push(`platform:${request.platform}`);
    }

    if (request.country) {
      parts.push(`country:${request.country}`);
    }

    // Add step event names to cache key
    parts.push(request.steps.map(s => s.eventName).join(','));

    return parts.join(':');
  }
}
