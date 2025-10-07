/**
 * Get Dashboard Metrics Use Case
 * 
 * Retrieves key metrics for executive dashboards and monitoring.
 * Provides real-time insights into platform health, user engagement, and business performance.
 * 
 * Metrics categories:
 * - User metrics (DAU, WAU, MAU, new signups)
 * - Engagement metrics (session duration, posts per user)
 * - Content metrics (posts, videos, livestreams, comments)
 * - Revenue metrics (MRR, ARPU, churn rate)
 * - Performance metrics (API latency, error rates)
 */

import { AnalyticsService, TimeRange } from '../../services/analytics-service';
import { DashboardMetrics } from '../../../domain/entities/analytics-event';
import { CacheService } from '../../../domain/services/cache-service';
import { logger } from '../../../observability/logger';
import { metrics } from '../../../observability/metrics';

export interface GetDashboardMetricsRequest {
  period: 'today' | 'yesterday' | 'week' | 'month' | 'custom';
  customRange?: TimeRange;
  includeRevenue?: boolean;
  includePerformance?: boolean;
}

export interface GetDashboardMetricsResponse {
  metrics: DashboardMetrics;
  compareToPrevious?: {
    dauChange: number; // Percentage change
    mauChange: number;
    signupsChange: number;
    engagementChange: number;
  };
  cacheHit: boolean;
}

export class GetDashboardMetricsUseCase {
  constructor(
    private analyticsService: AnalyticsService,
    private cacheService: CacheService
  ) {}

  async execute(
    request: GetDashboardMetricsRequest
  ): Promise<GetDashboardMetricsResponse> {
    const startTime = Date.now();

    try {
      logger.info('Getting dashboard metrics', { request });

      // Calculate time range
      const range = this.getTimeRange(request.period, request.customRange);

      // Check cache first
      const cacheKey = this.getCacheKey(request);
      const cached = await this.cacheService.get<DashboardMetrics>(cacheKey);

      if (cached) {
        logger.debug('Dashboard metrics cache hit', { cacheKey });
        
        return {
          metrics: cached,
          cacheHit: true,
        };
      }

      // Fetch metrics from analytics service
      const dashboardMetrics = await this.analyticsService.getDashboardMetrics(
        range
      );

      // Calculate comparison to previous period if requested
      let compareToPrevious;
      if (request.period !== 'custom') {
        compareToPrevious = await this.calculateComparison(range, dashboardMetrics);
      }

      // Cache the results
      const cacheTTL = this.getCacheTTL(request.period);
      await this.cacheService.set(cacheKey, dashboardMetrics, cacheTTL);

      const duration = Date.now() - startTime;

      metrics.histogram('dashboard_metrics.fetch_duration', duration, {
        period: request.period,
      });

      logger.info('Dashboard metrics retrieved', {
        duration,
        period: request.period,
        cacheHit: false,
      });

      return {
        metrics: dashboardMetrics,
        compareToPrevious,
        cacheHit: false,
      };
    } catch (error) {
      metrics.increment('dashboard_metrics.error', {
        period: request.period,
      });

      logger.error('Failed to get dashboard metrics', {
        error,
        request,
      });

      throw error;
    }
  }

  /**
   * Get time range based on period
   */
  private getTimeRange(
    period: string,
    customRange?: TimeRange
  ): TimeRange {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    switch (period) {
      case 'today':
        return {
          start: today,
          end: now,
        };

      case 'yesterday':
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        return {
          start: yesterday,
          end: today,
        };

      case 'week':
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return {
          start: weekAgo,
          end: now,
        };

      case 'month':
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return {
          start: monthAgo,
          end: now,
        };

      case 'custom':
        if (!customRange) {
          throw new Error('Custom range required for period=custom');
        }
        return customRange;

      default:
        throw new Error(`Invalid period: ${period}`);
    }
  }

  /**
   * Calculate comparison to previous period
   */
  private async calculateComparison(
    currentRange: TimeRange,
    currentMetrics: DashboardMetrics
  ): Promise<any> {
    try {
      // Calculate previous period range
      const duration = currentRange.end.getTime() - currentRange.start.getTime();
      const previousRange: TimeRange = {
        start: new Date(currentRange.start.getTime() - duration),
        end: currentRange.start,
      };

      // Fetch previous period metrics
      const previousMetrics = await this.analyticsService.getDashboardMetrics(
        previousRange
      );

      // Calculate percentage changes
      return {
        dauChange: this.calculatePercentageChange(
          previousMetrics.dailyActiveUsers,
          currentMetrics.dailyActiveUsers
        ),
        mauChange: this.calculatePercentageChange(
          previousMetrics.monthlyActiveUsers,
          currentMetrics.monthlyActiveUsers
        ),
        signupsChange: this.calculatePercentageChange(
          previousMetrics.newSignups,
          currentMetrics.newSignups
        ),
        engagementChange: this.calculatePercentageChange(
          previousMetrics.avgSessionDuration,
          currentMetrics.avgSessionDuration
        ),
      };
    } catch (error) {
      logger.warn('Failed to calculate comparison metrics', { error });
      return undefined;
    }
  }

  /**
   * Calculate percentage change
   */
  private calculatePercentageChange(oldValue: number, newValue: number): number {
    if (oldValue === 0) {
      return newValue > 0 ? 100 : 0;
    }

    return ((newValue - oldValue) / oldValue) * 100;
  }

  /**
   * Get cache key
   */
  private getCacheKey(request: GetDashboardMetricsRequest): string {
    const parts = ['dashboard_metrics', request.period];
    
    if (request.customRange) {
      parts.push(request.customRange.start.toISOString());
      parts.push(request.customRange.end.toISOString());
    }

    return parts.join(':');
  }

  /**
   * Get cache TTL based on period
   */
  private getCacheTTL(period: string): number {
    switch (period) {
      case 'today':
        return 300; // 5 minutes for real-time data
      case 'yesterday':
        return 3600; // 1 hour for yesterday
      case 'week':
        return 1800; // 30 minutes for weekly
      case 'month':
        return 3600; // 1 hour for monthly
      case 'custom':
        return 900; // 15 minutes for custom
      default:
        return 300;
    }
  }
}
