/**
 * Analytics Service
 * 
 * Handles event tracking, metrics calculation, and analytics queries.
 * Uses ClickHouse for OLAP (Online Analytical Processing) workloads.
 * 
 * Key features:
 * - High-volume event tracking (10K+ events/sec)
 * - Real-time metrics aggregation
 * - User behavior analysis
 * - Funnel and cohort analysis
 * - Performance monitoring
 */

import { v4 as uuidv4 } from 'uuid';
import { ClickHouseClient } from '../../infrastructure/analytics/clickhouse-client';
import {
  AnalyticsEvent,
  EventName,
  EventProperties,
  EventDimensions,
  DashboardMetrics,
  TimeSeries,
  TimeSeriesDataPoint,
  FunnelAnalysis,
  FunnelStep,
  CohortRetention,
  FeatureAdoption,
} from '../../domain/entities/analytics-event';
import { logger } from '../../observability/logger';
import { metrics } from '../../observability/metrics';

export interface TrackEventOptions {
  userId?: string;
  sessionId?: string;
  properties?: EventProperties;
  dimensions?: EventDimensions;
  ipAddress?: string;
  userAgent?: string;
}

export interface TimeRange {
  start: Date;
  end: Date;
}

export interface QueryFilters {
  userId?: string;
  platform?: string;
  country?: string;
  eventNames?: EventName[];
}

export class AnalyticsService {
  constructor(
    private clickhouse: ClickHouseClient
  ) {}

  /**
   * Track an analytics event
   * Events are batched and inserted in bulk for performance
   */
  async trackEvent(
    eventName: EventName,
    options: TrackEventOptions = {}
  ): Promise<string> {
    const eventId = uuidv4();
    const timestamp = new Date();

    try {
      const event: Record<string, any> = {
        id: eventId,
        event_name: eventName,
        user_id: options.userId || '',
        session_id: options.sessionId || '',
        properties: JSON.stringify(options.properties || {}),
        
        // Dimensions
        country: options.dimensions?.country || '',
        region: options.dimensions?.region || '',
        city: options.dimensions?.city || '',
        platform: options.dimensions?.platform || 'unknown',
        device: options.dimensions?.device || 'unknown',
        browser: options.dimensions?.browser || '',
        os: options.dimensions?.os || '',
        referrer: options.dimensions?.referrer || '',
        utm_source: options.dimensions?.utmSource || '',
        utm_medium: options.dimensions?.utmMedium || '',
        utm_campaign: options.dimensions?.utmCampaign || '',
        
        // Context
        ip_address: options.ipAddress || '',
        user_agent: options.userAgent || '',
        
        // Timestamps
        timestamp: timestamp.toISOString().slice(0, 19).replace('T', ' '),
        created_at: timestamp.toISOString().slice(0, 19).replace('T', ' '),
      };

      // Use batch insert for high performance
      this.clickhouse.batchInsert('events', event, 1000, 5000);

      metrics.increment('analytics.event.tracked', {
        event_name: eventName,
      });

      logger.debug('Event tracked', {
        eventId,
        eventName,
        userId: options.userId,
      });

      return eventId;
    } catch (error) {
      logger.error('Failed to track event', {
        error,
        eventName,
        options,
      });

      metrics.increment('analytics.event.error', {
        event_name: eventName,
      });

      throw error;
    }
  }

  /**
   * Track a page view
   * Convenience method for page view tracking
   */
  async trackPageView(
    url: string,
    options: TrackEventOptions = {}
  ): Promise<string> {
    return this.trackEvent('page.viewed', {
      ...options,
      properties: {
        ...options.properties,
        url,
      },
    });
  }

  /**
   * Track feature usage
   */
  async trackFeatureUsage(
    featureName: string,
    userId: string,
    options: TrackEventOptions = {}
  ): Promise<string> {
    return this.trackEvent('feature.used', {
      ...options,
      userId,
      properties: {
        ...options.properties,
        feature_name: featureName,
      },
    });
  }

  /**
   * Get dashboard metrics for a time period
   */
  async getDashboardMetrics(range: TimeRange): Promise<DashboardMetrics> {
    const startStr = this.formatDateTime(range.start);
    const endStr = this.formatDateTime(range.end);

    // Execute multiple queries in parallel
    const [
      dauResult,
      wauResult,
      mauResult,
      signupsResult,
      sessionMetrics,
      contentMetrics,
    ] = await Promise.all([
      // Daily Active Users
      this.clickhouse.query<{ users: number }>(
        `SELECT uniq(user_id) as users
         FROM events
         WHERE timestamp >= {start:DateTime}
           AND timestamp < {end:DateTime}
           AND user_id != ''`,
        { start: startStr, end: endStr }
      ),

      // Weekly Active Users
      this.clickhouse.query<{ users: number }>(
        `SELECT uniq(user_id) as users
         FROM events
         WHERE timestamp >= {start:DateTime} - INTERVAL 7 DAY
           AND timestamp < {end:DateTime}
           AND user_id != ''`,
        { start: startStr, end: endStr }
      ),

      // Monthly Active Users
      this.clickhouse.query<{ users: number }>(
        `SELECT uniq(user_id) as users
         FROM events
         WHERE timestamp >= {start:DateTime} - INTERVAL 30 DAY
           AND timestamp < {end:DateTime}
           AND user_id != ''`,
        { start: startStr, end: endStr }
      ),

      // New Signups
      this.clickhouse.query<{ count: number }>(
        `SELECT count() as count
         FROM events
         WHERE event_name = 'user.signup'
           AND timestamp >= {start:DateTime}
           AND timestamp < {end:DateTime}`,
        { start: startStr, end: endStr }
      ),

      // Session metrics
      this.clickhouse.query<{ avg_duration: number; avg_pageviews: number }>(
        `SELECT
           avg(duration) as avg_duration,
           avg(page_views) as avg_pageviews
         FROM user_sessions
         WHERE start_time >= {start:DateTime}
           AND start_time < {end:DateTime}`,
        { start: startStr, end: endStr }
      ),

      // Content metrics
      this.clickhouse.query<{
        posts: number;
        videos: number;
        livestreams: number;
        comments: number;
      }>(
        `SELECT
           countIf(event_name = 'post.created') as posts,
           countIf(event_name = 'video.uploaded') as videos,
           countIf(event_name = 'livestream.started') as livestreams,
           countIf(event_name = 'comment.created') as comments
         FROM events
         WHERE timestamp >= {start:DateTime}
           AND timestamp < {end:DateTime}`,
        { start: startStr, end: endStr }
      ),
    ]);

    return {
      dailyActiveUsers: dauResult[0]?.users || 0,
      weeklyActiveUsers: wauResult[0]?.users || 0,
      monthlyActiveUsers: mauResult[0]?.users || 0,
      newSignups: signupsResult[0]?.count || 0,
      avgSessionDuration: Math.round((sessionMetrics[0]?.avg_duration || 0) / 1000),
      avgPostsPerUser: 0, // TODO: Calculate from user stats
      avgTimeOnPlatform: Math.round((sessionMetrics[0]?.avg_duration || 0) / 60000),
      postsCreated: contentMetrics[0]?.posts || 0,
      videosUploaded: contentMetrics[0]?.videos || 0,
      livestreamsStarted: contentMetrics[0]?.livestreams || 0,
      commentsCreated: contentMetrics[0]?.comments || 0,
      period: range,
    };
  }

  /**
   * Get time series data for a metric
   */
  async getTimeSeries(
    eventName: EventName,
    range: TimeRange,
    interval: 'hour' | 'day' | 'week' = 'day',
    filters: QueryFilters = {}
  ): Promise<TimeSeries> {
    const startStr = this.formatDateTime(range.start);
    const endStr = this.formatDateTime(range.end);

    const timeFunction = this.getTimeFunction(interval);
    const whereClauses = this.buildWhereClause(filters);

    const query = `
      SELECT
        ${timeFunction} as timestamp,
        count() as value
      FROM events
      WHERE event_name = {eventName:String}
        AND timestamp >= {start:DateTime}
        AND timestamp < {end:DateTime}
        ${whereClauses}
      GROUP BY timestamp
      ORDER BY timestamp
    `;

    const results = await this.clickhouse.query<{
      timestamp: string;
      value: number;
    }>(query, {
      eventName,
      start: startStr,
      end: endStr,
    });

    const dataPoints: TimeSeriesDataPoint[] = results.map(row => ({
      timestamp: new Date(row.timestamp),
      value: row.value,
    }));

    return {
      metric: eventName,
      dataPoints,
      aggregation: 'count',
      interval,
    };
  }

  /**
   * Analyze conversion funnel
   */
  async analyzeFunnel(
    steps: FunnelStep[],
    range: TimeRange,
    filters: QueryFilters = {}
  ): Promise<FunnelAnalysis> {
    const startStr = this.formatDateTime(range.start);
    const endStr = this.formatDateTime(range.end);
    const whereClauses = this.buildWhereClause(filters);

    // Build funnel query using window functions
    const stepSelects = steps
      .map(
        (step, index) =>
          `countIf(event_name = '${step.eventName}') as step_${index}`
      )
      .join(',\n        ');

    const query = `
      SELECT
        ${stepSelects}
      FROM events
      WHERE timestamp >= {start:DateTime}
        AND timestamp < {end:DateTime}
        ${whereClauses}
    `;

    const result = await this.clickhouse.query<Record<string, number>>(query, {
      start: startStr,
      end: endStr,
    });

    const stepCounts = result[0] || {};
    const results = steps.map((step, index) => {
      const users = stepCounts[`step_${index}`] || 0;
      const previousUsers = index > 0 ? stepCounts[`step_${index - 1}`] || 1 : users;

      return {
        step,
        users,
        conversionRate: index > 0 ? (users / previousUsers) * 100 : 100,
        dropoffRate: index > 0 ? ((previousUsers - users) / previousUsers) * 100 : 0,
      };
    });

    return {
      funnelName: 'Custom Funnel',
      steps,
      period: range,
      results,
    };
  }

  /**
   * Analyze cohort retention
   */
  async analyzeCohortRetention(
    cohortPeriod: 'week' | 'month',
    periodsToTrack: number = 12
  ): Promise<CohortRetention[]> {
    // This is a complex query that requires multiple steps
    // Simplified version - full implementation would be more sophisticated

    const periodFunction =
      cohortPeriod === 'week' ? 'toStartOfWeek' : 'toStartOfMonth';

    const query = `
      SELECT
        ${periodFunction}(timestamp) as cohort_period,
        uniq(user_id) as user_count
      FROM events
      WHERE event_name = 'user.signup'
        AND timestamp >= now() - INTERVAL ${periodsToTrack} ${cohortPeriod.toUpperCase()}
      GROUP BY cohort_period
      ORDER BY cohort_period DESC
    `;

    const cohorts = await this.clickhouse.query<{
      cohort_period: string;
      user_count: number;
    }>(query);

    // TODO: Implement full retention calculation
    // For each cohort, calculate active users in subsequent periods

    return cohorts.map(cohort => ({
      cohort: {
        cohortId: cohort.cohort_period,
        period: cohort.cohort_period,
        periodType: cohortPeriod,
        userCount: cohort.user_count,
        signupDate: new Date(cohort.cohort_period),
      },
      retention: [],
    }));
  }

  /**
   * Get feature adoption metrics
   */
  async getFeatureAdoption(
    featureName: string,
    range: TimeRange
  ): Promise<FeatureAdoption> {
    const startStr = this.formatDateTime(range.start);
    const endStr = this.formatDateTime(range.end);

    const query = `
      SELECT
        uniq(user_id) as active_users,
        count() as total_usage
      FROM events
      WHERE event_name = 'feature.used'
        AND JSONExtractString(properties, 'feature_name') = {featureName:String}
        AND timestamp >= {start:DateTime}
        AND timestamp < {end:DateTime}
    `;

    const result = await this.clickhouse.query<{
      active_users: number;
      total_usage: number;
    }>(query, {
      featureName,
      start: startStr,
      end: endStr,
    });

    const totalUsersQuery = `
      SELECT uniq(user_id) as total_users
      FROM events
      WHERE timestamp >= {start:DateTime}
        AND timestamp < {end:DateTime}
        AND user_id != ''
    `;

    const totalUsersResult = await this.clickhouse.query<{ total_users: number }>(
      totalUsersQuery,
      { start: startStr, end: endStr }
    );

    const activeUsers = result[0]?.active_users || 0;
    const totalUsers = totalUsersResult[0]?.total_users || 1;
    const totalUsage = result[0]?.total_usage || 0;

    return {
      featureName,
      totalUsers,
      activeUsers,
      adoptionRate: (activeUsers / totalUsers) * 100,
      avgUsagePerUser: totalUsage / (activeUsers || 1),
      period: range,
    };
  }

  /**
   * Helper: Format date for ClickHouse
   */
  private formatDateTime(date: Date): string {
    return date.toISOString().slice(0, 19).replace('T', ' ');
  }

  /**
   * Helper: Get time grouping function
   */
  private getTimeFunction(interval: 'hour' | 'day' | 'week'): string {
    switch (interval) {
      case 'hour':
        return 'toStartOfHour(timestamp)';
      case 'day':
        return 'toDate(timestamp)';
      case 'week':
        return 'toStartOfWeek(timestamp)';
      default:
        return 'toDate(timestamp)';
    }
  }

  /**
   * Helper: Build WHERE clause from filters
   */
  private buildWhereClause(filters: QueryFilters): string {
    const clauses: string[] = [];

    if (filters.userId) {
      clauses.push(`AND user_id = '${filters.userId}'`);
    }

    if (filters.platform) {
      clauses.push(`AND platform = '${filters.platform}'`);
    }

    if (filters.country) {
      clauses.push(`AND country = '${filters.country}'`);
    }

    if (filters.eventNames && filters.eventNames.length > 0) {
      const names = filters.eventNames.map(n => `'${n}'`).join(',');
      clauses.push(`AND event_name IN (${names})`);
    }

    return clauses.join('\n        ');
  }
}
