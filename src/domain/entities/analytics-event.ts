/**
 * Analytics Event Entity
 * 
 * Represents a single analytics event tracked in the system.
 * Events are used for behavior tracking, metrics calculation, and business intelligence.
 */

export type EventName =
  // User events
  | 'user.signup'
  | 'user.login'
  | 'user.logout'
  | 'user.profile_updated'
  | 'user.email_verified'
  
  // Content events
  | 'post.created'
  | 'post.viewed'
  | 'post.liked'
  | 'post.unliked'
  | 'post.shared'
  | 'post.deleted'
  
  // Video events
  | 'video.uploaded'
  | 'video.watched'
  | 'video.watch_completed'
  | 'video.transcoding_completed'
  
  // Livestream events
  | 'livestream.started'
  | 'livestream.ended'
  | 'livestream.joined'
  | 'livestream.left'
  | 'livestream.chat_message'
  
  // Social events
  | 'user.followed'
  | 'user.unfollowed'
  | 'comment.created'
  | 'comment.liked'
  
  // Search events
  | 'search.performed'
  | 'search.result_clicked'
  
  // Billing events
  | 'subscription.started'
  | 'subscription.upgraded'
  | 'subscription.downgraded'
  | 'subscription.canceled'
  | 'payment.completed'
  | 'payment.failed'
  
  // Notification events
  | 'notification.sent'
  | 'notification.viewed'
  | 'notification.clicked'
  
  // Feature usage events
  | 'feature.used'
  | 'page.viewed'
  | 'api.called';

export interface EventDimensions {
  // User dimensions
  userId?: string;
  sessionId?: string;
  
  // Geographic dimensions
  country?: string;
  region?: string;
  city?: string;
  
  // Technical dimensions
  platform?: 'web' | 'ios' | 'android' | 'api';
  device?: 'desktop' | 'mobile' | 'tablet';
  browser?: string;
  os?: string;
  appVersion?: string;
  
  // Traffic dimensions
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
}

export interface EventProperties {
  [key: string]: string | number | boolean | null | undefined;
}

export interface AnalyticsEvent {
  // Identifiers
  id: string;
  eventName: EventName;
  
  // Core data
  timestamp: Date;
  userId?: string;
  sessionId?: string;
  
  // Event details
  properties: EventProperties;
  dimensions: EventDimensions;
  
  // Context
  ipAddress?: string;
  userAgent?: string;
  
  // Metadata
  createdAt: Date;
}

/**
 * Aggregated Metrics
 * Pre-calculated metrics for dashboard queries
 */
export interface AggregatedMetric {
  date: string; // YYYY-MM-DD format
  eventName: EventName;
  count: number;
  uniqueUsers: number;
  dimensions?: Record<string, string>;
}

/**
 * User Session
 * Tracks user activity within a session
 */
export interface UserSession {
  id: string;
  userId: string;
  
  // Session timing
  startTime: Date;
  endTime?: Date;
  duration?: number; // milliseconds
  
  // Activity
  pageViews: number;
  events: string[]; // Event IDs
  
  // Context
  platform: string;
  device: string;
  referrer?: string;
  
  // Engagement
  isActive: boolean;
  lastActivityAt: Date;
}

/**
 * Funnel Step
 * Represents a step in a conversion funnel
 */
export interface FunnelStep {
  name: string;
  eventName: EventName;
  order: number;
}

export interface FunnelAnalysis {
  funnelName: string;
  steps: FunnelStep[];
  period: {
    start: Date;
    end: Date;
  };
  results: Array<{
    step: FunnelStep;
    users: number;
    conversionRate: number; // Percentage
    dropoffRate: number; // Percentage
  }>;
}

/**
 * Cohort Analysis
 * Tracks retention by signup cohort
 */
export interface Cohort {
  cohortId: string;
  period: string; // YYYY-MM or YYYY-Www format
  periodType: 'month' | 'week';
  userCount: number;
  signupDate: Date;
}

export interface CohortRetention {
  cohort: Cohort;
  retention: Array<{
    period: number; // Weeks or months since signup
    activeUsers: number;
    retentionRate: number; // Percentage
  }>;
}

/**
 * Dashboard Metrics
 * Key metrics for executive dashboards
 */
export interface DashboardMetrics {
  // User metrics
  dailyActiveUsers: number;
  weeklyActiveUsers: number;
  monthlyActiveUsers: number;
  newSignups: number;
  
  // Engagement metrics
  avgSessionDuration: number; // seconds
  avgPostsPerUser: number;
  avgTimeOnPlatform: number; // minutes per day
  
  // Content metrics
  postsCreated: number;
  videosUploaded: number;
  livestreamsStarted: number;
  commentsCreated: number;
  
  // Revenue metrics (if applicable)
  monthlyRecurringRevenue?: number;
  averageRevenuePerUser?: number;
  churnRate?: number;
  
  // Performance metrics
  avgApiLatency?: number; // milliseconds
  errorRate?: number; // percentage
  
  // Period
  period: {
    start: Date;
    end: Date;
  };
}

/**
 * Feature Adoption
 * Tracks usage of specific features
 */
export interface FeatureAdoption {
  featureName: string;
  totalUsers: number;
  activeUsers: number;
  adoptionRate: number; // Percentage
  avgUsagePerUser: number;
  period: {
    start: Date;
    end: Date;
  };
}

/**
 * Time Series Data Point
 * For line charts and trends
 */
export interface TimeSeriesDataPoint {
  timestamp: Date;
  value: number;
  label?: string;
}

export interface TimeSeries {
  metric: string;
  dataPoints: TimeSeriesDataPoint[];
  aggregation: 'sum' | 'avg' | 'min' | 'max' | 'count';
  interval: 'minute' | 'hour' | 'day' | 'week' | 'month';
}
