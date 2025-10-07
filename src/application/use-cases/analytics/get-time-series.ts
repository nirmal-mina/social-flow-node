/**
 * Get Time Series Use Case
 * 
 * Retrieves time-series data for charts and visualizations.
 * Supports multiple aggregation intervals and filtering options.
 * 
 * Use cases:
 * - Line charts showing trends over time
 * - Event counts by hour/day/week
 * - User activity patterns
 * - Performance monitoring
 */

import { AnalyticsService, TimeRange, QueryFilters } from '../../services/analytics-service';
import {
  EventName,
  TimeSeries,
} from '../../../domain/entities/analytics-event';
import { CacheService } from '../../../domain/services/cache-service';
import { logger } from '../../../observability/logger';
import { metrics } from '../../../observability/metrics';

export interface GetTimeSeriesRequest {
  eventName: EventName;
  range: TimeRange;
  interval: 'hour' | 'day' | 'week';
  filters?: QueryFilters;
}

export interface GetTimeSeriesResponse {
  timeSeries: TimeSeries;
  cacheHit: boolean;
}

export class GetTimeSeriesUseCase {
  constructor(
    private analyticsService: AnalyticsService,
    private cacheService: CacheService
  ) {}

  async execute(
    request: GetTimeSeriesRequest
  ): Promise<GetTimeSeriesResponse> {
    const startTime = Date.now();

    try {
      logger.info('Getting time series data', { request });

      // Validate request
      this.validateRequest(request);

      // Check cache
      const cacheKey = this.getCacheKey(request);
      const cached = await this.cacheService.get<TimeSeries>(cacheKey);

      if (cached) {
        logger.debug('Time series cache hit', { cacheKey });
        
        return {
          timeSeries: cached,
          cacheHit: true,
        };
      }

      // Fetch time series data
      const timeSeries = await this.analyticsService.getTimeSeries(
        request.eventName,
        request.range,
        request.interval,
        request.filters || {}
      );

      // Cache the results
      const cacheTTL = this.getCacheTTL(request.interval);
      await this.cacheService.set(cacheKey, timeSeries, cacheTTL);

      const duration = Date.now() - startTime;

      metrics.histogram('time_series.fetch_duration', duration, {
        event_name: request.eventName,
        interval: request.interval,
      });

      logger.info('Time series data retrieved', {
        duration,
        eventName: request.eventName,
        dataPoints: timeSeries.dataPoints.length,
        cacheHit: false,
      });

      return {
        timeSeries,
        cacheHit: false,
      };
    } catch (error) {
      metrics.increment('time_series.error', {
        event_name: request.eventName,
      });

      logger.error('Failed to get time series data', {
        error,
        request,
      });

      throw error;
    }
  }

  /**
   * Validate request parameters
   */
  private validateRequest(request: GetTimeSeriesRequest): void {
    // Validate time range
    if (request.range.start >= request.range.end) {
      throw new Error('Start time must be before end time');
    }

    // Validate time range size based on interval
    const duration = request.range.end.getTime() - request.range.start.getTime();
    const maxDuration = this.getMaxDuration(request.interval);

    if (duration > maxDuration) {
      throw new Error(
        `Time range too large for interval ${request.interval}. Maximum: ${maxDuration / (1000 * 60 * 60 * 24)} days`
      );
    }
  }

  /**
   * Get maximum allowed duration for interval
   */
  private getMaxDuration(interval: string): number {
    const day = 24 * 60 * 60 * 1000;

    switch (interval) {
      case 'hour':
        return 7 * day; // Max 7 days for hourly
      case 'day':
        return 90 * day; // Max 90 days for daily
      case 'week':
        return 365 * day; // Max 365 days for weekly
      default:
        return 30 * day;
    }
  }

  /**
   * Get cache key
   */
  private getCacheKey(request: GetTimeSeriesRequest): string {
    const parts = [
      'time_series',
      request.eventName,
      request.interval,
      request.range.start.toISOString(),
      request.range.end.toISOString(),
    ];

    if (request.filters) {
      if (request.filters.userId) {
        parts.push(`user:${request.filters.userId}`);
      }
      if (request.filters.platform) {
        parts.push(`platform:${request.filters.platform}`);
      }
      if (request.filters.country) {
        parts.push(`country:${request.filters.country}`);
      }
    }

    return parts.join(':');
  }

  /**
   * Get cache TTL based on interval
   */
  private getCacheTTL(interval: string): number {
    switch (interval) {
      case 'hour':
        return 300; // 5 minutes for hourly
      case 'day':
        return 1800; // 30 minutes for daily
      case 'week':
        return 3600; // 1 hour for weekly
      default:
        return 600;
    }
  }
}
