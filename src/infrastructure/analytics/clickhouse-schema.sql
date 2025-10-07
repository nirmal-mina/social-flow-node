-- ClickHouse Analytics Schema
-- 
-- This schema defines tables for storing analytics events and aggregated metrics.
-- ClickHouse is optimized for OLAP (Online Analytical Processing) workloads.
-- 
-- Key features:
-- - Columnar storage for fast aggregations
-- - Partitioning by date for efficient queries
-- - TTL for automatic data cleanup (GDPR compliance)
-- - Materialized views for pre-aggregated metrics
-- - ReplacingMergeTree for deduplication

-- Create database
CREATE DATABASE IF NOT EXISTS analytics;

USE analytics;

-- =============================================================================
-- EVENTS TABLE
-- Stores all raw analytics events
-- =============================================================================

CREATE TABLE IF NOT EXISTS events (
    -- Identifiers
    id String,
    event_name String,
    
    -- User context
    user_id String,
    session_id String,
    
    -- Event data
    properties String, -- JSON string
    
    -- Dimensions
    country String,
    region String,
    city String,
    platform String,
    device String,
    browser String,
    os String,
    referrer String,
    utm_source String,
    utm_medium String,
    utm_campaign String,
    
    -- Technical
    ip_address String,
    user_agent String,
    
    -- Timestamps
    timestamp DateTime,
    created_at DateTime DEFAULT now()
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (event_name, user_id, timestamp)
TTL timestamp + INTERVAL 90 DAY  -- Keep events for 90 days (GDPR compliance)
SETTINGS index_granularity = 8192;

-- Indexes for faster queries
ALTER TABLE events ADD INDEX idx_user_id user_id TYPE bloom_filter GRANULARITY 1;
ALTER TABLE events ADD INDEX idx_session_id session_id TYPE bloom_filter GRANULARITY 1;
ALTER TABLE events ADD INDEX idx_country country TYPE bloom_filter GRANULARITY 1;
ALTER TABLE events ADD INDEX idx_platform platform TYPE bloom_filter GRANULARITY 1;

-- =============================================================================
-- AGGREGATED METRICS (Materialized View)
-- Pre-calculated daily metrics for fast dashboard queries
-- =============================================================================

CREATE TABLE IF NOT EXISTS aggregated_metrics (
    date Date,
    event_name String,
    count UInt64,
    unique_users UInt64,
    
    -- Optional dimensions
    country String DEFAULT '',
    platform String DEFAULT '',
    device String DEFAULT ''
)
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, event_name, country, platform, device)
SETTINGS index_granularity = 8192;

-- Materialized view to automatically populate aggregated_metrics
CREATE MATERIALIZED VIEW IF NOT EXISTS aggregated_metrics_mv
TO aggregated_metrics
AS SELECT
    toDate(timestamp) as date,
    event_name,
    count() as count,
    uniq(user_id) as unique_users,
    country,
    platform,
    device
FROM events
GROUP BY date, event_name, country, platform, device;

-- =============================================================================
-- USER SESSIONS TABLE
-- Tracks user activity sessions
-- =============================================================================

CREATE TABLE IF NOT EXISTS user_sessions (
    -- Identifiers
    id String,
    user_id String,
    
    -- Timing
    start_time DateTime,
    end_time DateTime,
    duration UInt32, -- milliseconds
    
    -- Activity
    page_views UInt32,
    event_count UInt32,
    
    -- Context
    platform String,
    device String,
    referrer String,
    
    -- Status
    is_active UInt8,
    last_activity_at DateTime,
    
    -- Timestamps
    created_at DateTime DEFAULT now()
)
ENGINE = ReplacingMergeTree(created_at)
PARTITION BY toYYYYMMDD(start_time)
ORDER BY (user_id, id)
TTL start_time + INTERVAL 180 DAY
SETTINGS index_granularity = 8192;

-- =============================================================================
-- DAILY ACTIVE USERS (Materialized View)
-- Pre-calculated DAU for fast queries
-- =============================================================================

CREATE TABLE IF NOT EXISTS daily_active_users (
    date Date,
    user_count UInt64,
    platform String DEFAULT '',
    country String DEFAULT ''
)
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, platform, country)
SETTINGS index_granularity = 8192;

CREATE MATERIALIZED VIEW IF NOT EXISTS daily_active_users_mv
TO daily_active_users
AS SELECT
    toDate(timestamp) as date,
    uniq(user_id) as user_count,
    platform,
    country
FROM events
WHERE user_id != ''
GROUP BY date, platform, country;

-- =============================================================================
-- FUNNEL EVENTS TABLE
-- Optimized for funnel analysis queries
-- =============================================================================

CREATE TABLE IF NOT EXISTS funnel_events (
    user_id String,
    event_name String,
    timestamp DateTime,
    properties String -- JSON
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (user_id, timestamp)
TTL timestamp + INTERVAL 90 DAY
SETTINGS index_granularity = 8192;

-- Materialized view to populate funnel_events
CREATE MATERIALIZED VIEW IF NOT EXISTS funnel_events_mv
TO funnel_events
AS SELECT
    user_id,
    event_name,
    timestamp,
    properties
FROM events
WHERE event_name IN (
    'user.signup',
    'post.created',
    'video.uploaded',
    'subscription.started',
    'payment.completed'
);

-- =============================================================================
-- COHORT ANALYSIS TABLE
-- Tracks user retention by signup cohort
-- =============================================================================

CREATE TABLE IF NOT EXISTS user_cohorts (
    user_id String,
    cohort_period String, -- YYYY-MM or YYYY-Www
    cohort_date Date,
    signup_date DateTime,
    
    -- Activity tracking
    last_active_date Date,
    total_events UInt32,
    
    -- Metadata
    country String,
    platform String,
    referrer String
)
ENGINE = ReplacingMergeTree(signup_date)
PARTITION BY toYYYYMM(cohort_date)
ORDER BY (cohort_period, user_id)
SETTINGS index_granularity = 8192;

-- =============================================================================
-- REVENUE METRICS TABLE
-- Tracks subscription and payment metrics
-- =============================================================================

CREATE TABLE IF NOT EXISTS revenue_metrics (
    date Date,
    
    -- Subscription metrics
    new_subscriptions UInt32,
    canceled_subscriptions UInt32,
    active_subscriptions UInt32,
    
    -- Revenue
    revenue Decimal(10, 2),
    mrr Decimal(10, 2), -- Monthly Recurring Revenue
    arpu Decimal(10, 2), -- Average Revenue Per User
    
    -- Churn
    churn_rate Float32,
    
    -- Plan breakdown
    free_users UInt32,
    pro_users UInt32,
    enterprise_users UInt32
)
ENGINE = ReplacingMergeTree(date)
PARTITION BY toYYYYMM(date)
ORDER BY date
SETTINGS index_granularity = 8192;

-- =============================================================================
-- FEATURE USAGE TABLE
-- Tracks usage of specific features
-- =============================================================================

CREATE TABLE IF NOT EXISTS feature_usage (
    date Date,
    feature_name String,
    user_id String,
    usage_count UInt32
)
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, feature_name, user_id)
TTL date + INTERVAL 180 DAY
SETTINGS index_granularity = 8192;

-- =============================================================================
-- PERFORMANCE METRICS TABLE
-- Tracks API performance and errors
-- =============================================================================

CREATE TABLE IF NOT EXISTS performance_metrics (
    timestamp DateTime,
    
    -- Request info
    method String,
    endpoint String,
    status_code UInt16,
    
    -- Performance
    duration UInt32, -- milliseconds
    is_error UInt8,
    error_type String,
    
    -- Context
    user_id String,
    platform String
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (endpoint, timestamp)
TTL timestamp + INTERVAL 30 DAY
SETTINGS index_granularity = 8192;

-- Materialized view for average latency
CREATE MATERIALIZED VIEW IF NOT EXISTS avg_latency_mv
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (endpoint, toStartOfHour(timestamp))
AS SELECT
    endpoint,
    toStartOfHour(timestamp) as hour,
    avgState(duration) as avg_duration,
    quantileState(0.95)(duration) as p95_duration,
    countState() as request_count,
    sumState(is_error) as error_count
FROM performance_metrics
GROUP BY endpoint, hour;

-- =============================================================================
-- HELPFUL QUERIES
-- =============================================================================

-- Query 1: Daily Active Users (last 30 days)
-- SELECT date, sum(user_count) as dau
-- FROM daily_active_users
-- WHERE date >= today() - 30
-- GROUP BY date
-- ORDER BY date;

-- Query 2: Event counts by type (today)
-- SELECT event_name, count() as count, uniq(user_id) as unique_users
-- FROM events
-- WHERE toDate(timestamp) = today()
-- GROUP BY event_name
-- ORDER BY count DESC;

-- Query 3: Top countries by users (last 7 days)
-- SELECT country, uniq(user_id) as users
-- FROM events
-- WHERE timestamp >= now() - INTERVAL 7 DAY
-- GROUP BY country
-- ORDER BY users DESC
-- LIMIT 10;

-- Query 4: Funnel analysis (signup -> post -> subscription)
-- SELECT
--     countIf(event_name = 'user.signup') as signups,
--     countIf(event_name = 'post.created') as posts,
--     countIf(event_name = 'subscription.started') as subscriptions,
--     round(countIf(event_name = 'post.created') / countIf(event_name = 'user.signup') * 100, 2) as signup_to_post_rate,
--     round(countIf(event_name = 'subscription.started') / countIf(event_name = 'user.signup') * 100, 2) as signup_to_subscription_rate
-- FROM events
-- WHERE timestamp >= now() - INTERVAL 30 DAY;

-- Query 5: Average session duration by platform
-- SELECT
--     platform,
--     avg(duration) / 1000 as avg_duration_seconds,
--     avg(page_views) as avg_page_views
-- FROM user_sessions
-- WHERE start_time >= now() - INTERVAL 7 DAY
-- GROUP BY platform;
