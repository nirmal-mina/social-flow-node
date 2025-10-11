# Architecture Diagrams & Visual Representations

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [Data Flow Diagrams](#2-data-flow-diagrams)
3. [Database Design](#3-database-design)
4. [Component Diagrams](#4-component-diagrams)
5. [Sequence Diagrams](#5-sequence-diagrams)
6. [Deployment Architecture](#6-deployment-architecture)

---

## 1. System Architecture

### High-Level System Overview

```
┌────────────────────────────────────────────────────────────────────────────┐
│                             CLIENT LAYER                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  Web Client  │  │ Mobile (iOS) │  │Mobile(Android)│  │  Desktop App │  │
│  │   (React)    │  │   (Swift)    │  │   (Kotlin)    │  │  (Electron)  │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬────────┘  └──────┬───────┘  │
│         │                 │                  │                   │          │
│         └─────────────────┴──────────────────┴───────────────────┘          │
│                                     │                                        │
└─────────────────────────────────────┼────────────────────────────────────────┘
                                     │
                              HTTPS/WSS/HTTP2
                                     │
┌─────────────────────────────────────▼────────────────────────────────────────┐
│                          AWS CLOUD INFRASTRUCTURE                            │
│                                                                               │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                         EDGE LAYER                                   │    │
│  │  ┌────────────┐  ┌──────────────┐  ┌─────────────┐                │    │
│  │  │  Route 53  │→ │  CloudFront  │→ │   AWS WAF   │                │    │
│  │  │    (DNS)   │  │    (CDN)     │  │ (Firewall)  │                │    │
│  │  └────────────┘  └──────────────┘  └─────────────┘                │    │
│  └───────────────────────────────┬──────────────────────────────────────┘    │
│                                  │                                           │
│  ┌───────────────────────────────▼──────────────────────────────────────┐   │
│  │                          API GATEWAY LAYER                            │   │
│  │                                                                       │   │
│  │  ┌──────────────────────────┐    ┌──────────────────────────────┐   │   │
│  │  │   AWS AppSync (GraphQL)  │    │ API Gateway (REST + WebSocket│   │   │
│  │  │  • Real-time Subscriptions│    │  • REST Endpoints            │   │   │
│  │  │  • Data Fetching          │    │  • WebSocket Connections    │   │   │
│  │  │  • Caching                │    │  • Rate Limiting            │   │   │
│  │  └─────────┬────────────────┘    └──────────┬───────────────────┘   │   │
│  └────────────┼─────────────────────────────────┼───────────────────────┘   │
│               │                                 │                           │
│  ┌────────────▼─────────────────────────────────▼───────────────────────┐   │
│  │                        COMPUTE LAYER (Lambda)                         │   │
│  │                                                                       │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌──────────────┐  ┌───────────┐ │   │
│  │  │   GraphQL   │  │    REST     │  │   Event      │  │ Background│ │   │
│  │  │  Resolvers  │  │   Handlers  │  │   Handlers   │  │   Jobs    │ │   │
│  │  │             │  │             │  │              │  │           │ │   │
│  │  │ • User API  │  │ • Media API │  │ • S3 Events  │  │ • Fanout  │ │   │
│  │  │ • Post API  │  │ • Live API  │  │ • Streams    │  │ • Index   │ │   │
│  │  │ • Feed API  │  │ • Admin API │  │ • Webhooks   │  │ • Notify  │ │   │
│  │  └─────────────┘  └─────────────┘  └──────────────┘  └───────────┘ │   │
│  └───────────────────────────────┬───────────────────────────────────────┘   │
│                                  │                                           │
│  ┌───────────────────────────────▼───────────────────────────────────────┐   │
│  │                         DATA & STORAGE LAYER                          │   │
│  │                                                                       │   │
│  │  ┌───────────────┐  ┌──────────────┐  ┌────────────┐  ┌──────────┐ │   │
│  │  │   DynamoDB    │  │    Redis     │  │ OpenSearch │  │    S3    │ │   │
│  │  │ (Single Table)│  │ (ElastiCache)│  │(Full-text) │  │ (Media)  │ │   │
│  │  │               │  │              │  │            │  │          │ │   │
│  │  │ • Users       │  │ • Cache      │  │ • Posts    │  │ • Videos │ │   │
│  │  │ • Posts       │  │ • Sessions   │  │ • Users    │  │ • Images │ │   │
│  │  │ • Videos      │  │ • Feed Cache │  │ • Hashtags │  │ • Docs   │ │   │
│  │  │ • Follows     │  │ • Rate Limit │  │ • Videos   │  │          │ │   │
│  │  └───────────────┘  └──────────────┘  └────────────┘  └──────────┘ │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │                        MEDIA PROCESSING LAYER                         │   │
│  │                                                                       │   │
│  │  ┌────────────────┐  ┌──────────────┐  ┌───────────────────────┐   │   │
│  │  │ MediaConvert   │  │ Amazon IVS   │  │    Rekognition        │   │   │
│  │  │ (Transcoding)  │  │(Live Stream) │  │ (Content Moderation)  │   │   │
│  │  │                │  │              │  │                       │   │   │
│  │  │ • 240p - 4K    │  │ • Low Latency│  │ • NSFW Detection      │   │   │
│  │  │ • HLS/DASH     │  │ • Recording  │  │ • Face Detection      │   │   │
│  │  │ • Thumbnails   │  │ • DVR        │  │ • Object Recognition  │   │   │
│  │  └────────────────┘  └──────────────┘  └───────────────────────┘   │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │                          AI/ML SERVICES LAYER                         │   │
│  │                                                                       │   │
│  │  ┌─────────────────┐  ┌─────────────┐  ┌──────────────────────┐    │   │
│  │  │   Personalize   │  │  Comprehend │  │     SageMaker        │    │   │
│  │  │(Recommendations)│  │(NLP/Toxicity)│  │  (Custom Models)     │    │   │
│  │  │                 │  │             │  │                      │    │   │
│  │  │ • User-User CF  │  │ • Sentiment │  │ • Trend Prediction   │    │   │
│  │  │ • Item-Item CF  │  │ • Toxicity  │  │ • Engagement Scoring │    │   │
│  │  │ • Ranking       │  │ • Language  │  │ • Fraud Detection    │    │   │
│  │  └─────────────────┘  └─────────────┘  └──────────────────────┘    │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │                     MESSAGING & EVENT LAYER                           │   │
│  │                                                                       │   │
│  │  ┌──────────────┐  ┌─────────────┐  ┌────────────┐  ┌────────────┐ │   │
│  │  │ EventBridge  │  │     SQS     │  │    SNS     │  │  Kinesis   │ │   │
│  │  │ (Event Bus)  │  │  (Queues)   │  │  (Topics)  │  │ (Streams)  │ │   │
│  │  │              │  │             │  │            │  │            │ │   │
│  │  │ • S3 Events  │  │ • Fanout Q  │  │ • Notif    │  │ • Analytics│ │   │
│  │  │ • Media      │  │ • Index Q   │  │ • Email    │  │ • Real-time│ │   │
│  │  │ • Custom     │  │ • Notif Q   │  │ • SMS      │  │ • Logs     │ │   │
│  │  └──────────────┘  └─────────────┘  └────────────┘  └────────────┘ │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │                    SECURITY & IDENTITY LAYER                          │   │
│  │                                                                       │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌─────────────────────────┐   │   │
│  │  │   Cognito    │  │ IAM Roles/   │  │   Secrets Manager       │   │   │
│  │  │ (Auth/AuthZ) │  │   Policies   │  │   (API Keys/Creds)      │   │   │
│  │  │              │  │              │  │                         │   │   │
│  │  │ • User Pools │  │ • Lambda     │  │ • DB Passwords          │   │   │
│  │  │ • Identity   │  │ • S3 Buckets │  │ • Third-party Keys      │   │   │
│  │  │ • MFA        │  │ • DynamoDB   │  │ • JWT Secrets           │   │   │
│  │  │ • OAuth      │  │ • API Gateway│  │ • Rotation              │   │   │
│  │  └──────────────┘  └──────────────┘  └─────────────────────────┘   │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │                     OBSERVABILITY & MONITORING                        │   │
│  │                                                                       │   │
│  │  ┌──────────────┐  ┌─────────────┐  ┌──────────────────────────┐   │   │
│  │  │  CloudWatch  │  │    X-Ray    │  │     CloudTrail           │   │   │
│  │  │(Logs/Metrics)│  │  (Tracing)  │  │   (Audit Logs)           │   │   │
│  │  │              │  │             │  │                          │   │   │
│  │  │ • Dashboards │  │ • Service   │  │ • API Calls              │   │   │
│  │  │ • Alarms     │  │   Map       │  │ • Resource Changes       │   │   │
│  │  │ • Log Groups │  │ • Traces    │  │ • Compliance             │   │   │
│  │  └──────────────┘  └─────────────┘  └──────────────────────────┘   │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Data Flow Diagrams

### User Authentication Flow

```
┌────────┐                  ┌─────────┐                 ┌─────────┐
│ Client │                  │   API   │                 │ Cognito │
└───┬────┘                  └────┬────┘                 └────┬────┘
    │                            │                           │
    │  POST /auth/login          │                           │
    │  {username, password}      │                           │
    ├───────────────────────────>│                           │
    │                            │                           │
    │                            │  AdminInitiateAuth        │
    │                            ├──────────────────────────>│
    │                            │                           │
    │                            │  <Auth Tokens>            │
    │                            │<──────────────────────────┤
    │                            │                           │
    │                            │  GetUser                  │
    │                            ├──────────────────────────>│
    │                            │                           │
    │                            │  <User Info>              │
    │                            │<──────────────────────────┤
    │                            │                           │
    │                            │  [Store Session in Redis] │
    │                            │                           │
    │  {accessToken,             │                           │
    │   refreshToken,            │                           │
    │   user{}}                  │                           │
    │<───────────────────────────┤                           │
    │                            │                           │
    │  Subsequent requests       │                           │
    │  with Bearer token         │                           │
    ├───────────────────────────>│                           │
    │                            │                           │
    │                            │  [Validate JWT]           │
    │                            │  [Check Redis Session]    │
    │                            │                           │
    │  <Response>                │                           │
    │<───────────────────────────┤                           │
```

### Post Creation & Timeline Fanout Flow

```
┌─────┐     ┌─────┐     ┌────────┐     ┌──────────┐     ┌─────┐
│User │     │ API │     │DynamoDB│     │EventBridge│    │ SQS │
└──┬──┘     └──┬──┘     └───┬────┘     └─────┬─────┘     └──┬──┘
   │           │             │                 │              │
   │ CreatePost│             │                 │              │
   ├──────────>│             │                 │              │
   │           │             │                 │              │
   │           │ SavePost    │                 │              │
   │           ├────────────>│                 │              │
   │           │             │                 │              │
   │           │ <PostSaved> │                 │              │
   │           │<────────────┤                 │              │
   │           │             │                 │              │
   │           │ PublishEvent│                 │              │
   │           ├─────────────┼────────────────>│              │
   │           │             │                 │              │
   │           │             │                 │ RouteToQueues│
   │           │             │                 ├─────────────>│
   │           │             │                 │              │
   │  <Success>│             │                 │              │  ┌──────────┐
   │<──────────┤             │                 │              ├─>│Fanout Q  │
   │           │             │                 │              │  └────┬─────┘
   │           │             │                 │              │       │
   │           │             │                 │              │       │ Lambda
   │           │             │                 │              │       │ triggers
   │           │             │                 │              │       ▼
   │           │             │                 │              │  ┌──────────┐
   │           │             │<──────────Write to Followers───┤─ │Timeline  │
   │           │             │                 Timelines      │  │ Fanout   │
   │           │             │                                │  │ Handler  │
   │           │             │                                │  └──────────┘
   │           │             │                                │
   │           │             │                                ├─>┌──────────┐
   │           │             │                                │  │Search    │
   │           │             │<──────────Index Post───────────┤─ │Indexer   │
   │           │             │                                │  │Handler   │
   │           │             │                                │  └──────────┘
   │           │             │                                │
   │           │             │                                ├─>┌──────────┐
   │           │             │                                │  │Notif     │
   │           │             │<──────Send Notifications───────┤─ │Dispatcher│
   │           │             │                                │  │Handler   │
   │           │             │                                │  └──────────┘
```

### Feed Generation Flow

```
┌──────┐      ┌─────┐      ┌─────┐      ┌────────┐      ┌──────────┐
│Client│      │ API │      │Redis│      │DynamoDB│      │Personalize│
└──┬───┘      └──┬──┘      └──┬──┘      └───┬────┘      └─────┬─────┘
   │             │             │             │                  │
   │ GetFeed     │             │             │                  │
   ├────────────>│             │             │                  │
   │             │             │             │                  │
   │             │ CheckCache  │             │                  │
   │             ├────────────>│             │                  │
   │             │             │             │                  │
   │             │  CacheMiss  │             │                  │
   │             │<────────────┤             │                  │
   │             │             │             │                  │
   │             │ GetPersonalizedRecs       │                  │
   │             ├─────────────┼─────────────┼─────────────────>│
   │             │             │             │                  │
   │             │             │             │  <RecVideoIDs>   │
   │             │<────────────┼─────────────┼──────────────────┤
   │             │             │             │                  │
   │             │ GetFollowingPosts         │                  │
   │             ├─────────────┼────────────>│                  │
   │             │             │             │                  │
   │             │             │  <Posts>    │                  │
   │             │<────────────┼─────────────┤                  │
   │             │             │             │                  │
   │             │ GetTrendingPosts          │                  │
   │             ├─────────────┼────────────>│                  │
   │             │             │             │                  │
   │             │             │  <Posts>    │                  │
   │             │<────────────┼─────────────┤                  │
   │             │             │             │                  │
   │             │ [Merge & Rank]            │                  │
   │             │ [Apply Diversity]         │                  │
   │             │ [Paginate]                │                  │
   │             │             │             │                  │
   │             │ CacheFeed   │             │                  │
   │             ├────────────>│             │                  │
   │             │             │             │                  │
   │  <Feed>     │             │             │                  │
   │<────────────┤             │             │                  │
```

---

## 3. Database Design

### DynamoDB Single-Table Schema

```
┌──────────────────────────────────────────────────────────────────────┐
│                    TABLE: social-flow-main                            │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Primary Key:                                                        │
│  ├─ PK  (Partition Key)  - String                                   │
│  └─ SK  (Sort Key)       - String                                   │
│                                                                      │
│  Global Secondary Indexes:                                           │
│  ├─ GSI1: GSI1PK / GSI1SK  (Time-based queries)                    │
│  ├─ GSI2: GSI2PK / GSI2SK  (Trending/Score queries)                │
│  └─ GSI3: GSI3PK / GSI3SK  (User content queries)                  │
│                                                                      │
│  Additional Attributes:                                              │
│  ├─ EntityType  - String (USER, POST, COMMENT, etc.)               │
│  ├─ version     - Number (Optimistic locking)                       │
│  ├─ ttl         - Number (Auto-expiration timestamp)                │
│  └─ ...entity-specific fields...                                    │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘

Access Patterns:

1. USER PATTERNS:
   ┌────────────────────────────────────────────────┐
   │ PK: USER#<userId>                              │
   │ SK: PROFILE             → User profile data    │
   │ SK: SETTINGS            → User settings        │
   │ SK: SUBSCRIPTION        → Subscription info    │
   │ SK: FOLLOWING#<userId2> → Following edge       │
   │ SK: FOLLOWER#<userId3>  → Follower edge        │
   └────────────────────────────────────────────────┘

2. POST PATTERNS:
   ┌────────────────────────────────────────────────┐
   │ PK: POST#<postId>                              │
   │ SK: METADATA            → Post content/meta    │
   │ SK: COMMENT#<commentId> → Comment on post      │
   │ SK: REACTION#<userId>   → User reaction        │
   │                                                │
   │ GSI1PK: POST                                   │
   │ GSI1SK: <timestamp>     → All posts timeline   │
   │                                                │
   │ GSI3PK: USER#<authorId>                        │
   │ GSI3SK: POST#<timestamp> → Author's posts      │
   └────────────────────────────────────────────────┘

3. TIMELINE PATTERNS:
   ┌────────────────────────────────────────────────┐
   │ PK: TIMELINE#<userId>                          │
   │ SK: POSTREF#<postId>#<timestamp>               │
   │     → Denormalized post reference in timeline  │
   └────────────────────────────────────────────────┘

4. HASHTAG PATTERNS:
   ┌────────────────────────────────────────────────┐
   │ PK: HASHTAG#<tag>                              │
   │ SK: POSTREF#<postId>#<timestamp>               │
   │     → Posts with hashtag                       │
   │                                                │
   │ GSI1PK: HASHTAG#<tag>                          │
   │ GSI1SK: <timestamp>     → Chronological posts  │
   └────────────────────────────────────────────────┘

5. VIDEO PATTERNS:
   ┌────────────────────────────────────────────────┐
   │ PK: VIDEO#<videoId>                            │
   │ SK: METADATA            → Video info           │
   │ SK: RENDITION#<quality> → Quality variant      │
   │ SK: JOB#<jobId>         → Processing job       │
   └────────────────────────────────────────────────┘

6. LIVESTREAM PATTERNS:
   ┌────────────────────────────────────────────────┐
   │ PK: LIVESTREAM#<streamId>                      │
   │ SK: METADATA            → Stream info          │
   │ SK: CHAT#<messageId>    → Chat message         │
   └────────────────────────────────────────────────┘

7. NOTIFICATION PATTERNS:
   ┌────────────────────────────────────────────────┐
   │ PK: USER#<userId>                              │
   │ SK: NOTIFICATION#<notifId>                     │
   │     → User's notifications                     │
   │                                                │
   │ SK: NOTIFICATION#UNREAD#<timestamp>            │
   │     → Unread notifications (GSI query)         │
   └────────────────────────────────────────────────┘
```

### Caching Strategy (Redis)

```
┌──────────────────────────────────────────────────────────────┐
│                     REDIS CACHE PATTERNS                      │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  Key Pattern             TTL        Data Type    Purpose     │
│  ─────────────────────────────────────────────────────────   │
│                                                              │
│  user:profile:{id}       1h         Hash        User profile│
│  user:session:{token}    30d        Hash        Session data│
│  user:followers:{id}     30m        Set         Follower IDs│
│  user:following:{id}     30m        Set         Following IDs│
│                                                              │
│  post:meta:{id}          15m        Hash        Post metadata│
│  post:engagement:{id}    5m         Hash        Like/comment counts│
│                                                              │
│  feed:{userId}:v1        10m        List        Home timeline│
│  feed:{userId}:video     10m        List        Video feed  │
│  feed:trending:v1        5m         ZSet        Trending posts│
│  feed:hashtag:{tag}      10m        List        Hashtag feed│
│                                                              │
│  video:meta:{id}         1h         Hash        Video info  │
│  video:status:{id}       5m         String      Processing status│
│                                                              │
│  rec:personal:{userId}   1h         List        Recommendations│
│  rec:similar:{videoId}   2h         List        Similar videos│
│                                                              │
│  rate:{endpoint}:{ip}    1m         String      Rate limiting│
│  rate:{userId}:{action}  1h         String      User rate limits│
│                                                              │
│  notif:unread:{userId}   5m         String      Unread count│
│                                                              │
│  search:query:{hash}     30m        List        Search results│
│  search:suggestions:{q}  1h         List        Autocomplete│
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## 4. Component Diagrams

### Domain Layer Components

```
┌─────────────────────────────────────────────────────────────────┐
│                        DOMAIN LAYER                              │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                       ENTITIES                              │ │
│  │                                                              │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────┐ │ │
│  │  │   User   │  │   Post   │  │  Video   │  │  Comment  │ │ │
│  │  │          │  │          │  │          │  │           │ │ │
│  │  │ +id      │  │ +id      │  │ +id      │  │ +id       │ │ │
│  │  │ +username│  │ +content │  │ +title   │  │ +content  │ │ │
│  │  │ +email   │  │ +author  │  │ +author  │  │ +author   │ │ │
│  │  │          │  │ +media   │  │ +duration│  │ +postId   │ │ │
│  │  │ create() │  │ create() │  │ create() │  │ create()  │ │ │
│  │  │ update() │  │ update() │  │ update() │  │ update()  │ │ │
│  │  └──────────┘  └──────────┘  └──────────┘  └───────────┘ │ │
│  │                                                              │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────┐ │ │
│  │  │Livestream│  │Notification│ │Subscription│ │  Follow   │ │ │
│  │  └──────────┘  └──────────┘  └──────────┘  └───────────┘ │ │
│  └──────────────────────────────────────────────────────────┘ │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                    VALUE OBJECTS                            │ │
│  │                                                              │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────┐ │ │
│  │  │  Email   │  │ Username │  │ Password │  │    URL    │ │ │
│  │  │          │  │          │  │          │  │           │ │ │
│  │  │ +value   │  │ +value   │  │ +hash    │  │ +value    │ │ │
│  │  │ validate()│  │ validate()│  │ verify() │  │ validate()│ │ │
│  │  │ equals() │  │ equals() │  │ equals() │  │ equals()  │ │ │
│  │  └──────────┘  └──────────┘  └──────────┘  └───────────┘ │ │
│  │                                                              │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐                 │ │
│  │  │  Money   │  │Identifier│  │PostType  │                 │ │ │
│  │  └──────────┘  └──────────┘  └──────────┘                 │ │
│  └──────────────────────────────────────────────────────────┘ │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                  DOMAIN SERVICES                            │ │
│  │                                                              │ │
│  │  ┌───────────────────┐  ┌──────────────────────────────┐  │ │
│  │  │ContentSafetyService│  │  FeedGenerationService       │  │ │
│  │  │                    │  │                              │  │ │
│  │  │ +checkContent()    │  │  +generateTimeline()         │  │ │
│  │  │ +moderateVideo()   │  │  +rankPosts()                │  │ │
│  │  │ +detectToxicity()  │  │  +applyDiversity()           │  │ │
│  │  └───────────────────┘  └──────────────────────────────┘  │ │
│  └──────────────────────────────────────────────────────────┘ │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                REPOSITORY INTERFACES (Ports)                │ │
│  │                                                              │ │
│  │  ┌──────────────────┐  ┌──────────────────────────────┐   │ │
│  │  │«interface»        │  │«interface»                   │   │ │
│  │  │IUserRepository    │  │IPostRepository               │   │ │
│  │  │                   │  │                              │   │ │
│  │  │ +findById()       │  │  +findById()                 │   │ │
│  │  │ +save()           │  │  +save()                     │   │ │
│  │  │ +delete()         │  │  +delete()                   │   │ │
│  │  └──────────────────┘  └──────────────────────────────┘   │ │
│  └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

---

## 5. Sequence Diagrams

### Video Upload & Processing Sequence

```
User     API      Lambda    S3      EventBridge  MediaConvert  CloudFront  DynamoDB  SNS
 │        │         │        │           │             │            │         │       │
 │ GET    │         │        │           │             │            │         │       │
 │ Upload │         │        │           │             │            │         │       │
 │  URL   │         │        │           │             │            │         │       │
 ├───────>│         │        │           │             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │ Invoke  │        │           │             │            │         │       │
 │        │ Initiate│        │           │             │            │         │       │
 │        ├────────>│        │           │             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │Generate│           │             │            │         │       │
 │        │         │Presigned           │             │            │         │       │
 │        │         │  URL   │           │             │            │         │       │
 │        │         ├───────>│           │             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │ <URL>  │           │             │            │         │       │
 │        │         │<───────┤           │             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │ Create │           │             │            │         │       │
 │        │         │ Video  │           │             │            │         │       │
 │        │         │ Record │           │             │            │         │       │
 │        │         ├────────┼───────────┼─────────────┼────────────┼────────>│       │
 │        │         │        │           │             │            │         │       │
 │        │ <URL>   │        │           │             │            │         │       │
 │<───────┤         │        │           │             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │ PUT    │         │        │           │             │            │         │       │
 │ Video  │         │        │           │             │            │         │       │
 │ File   │         │        │           │             │            │         │       │
 ├────────┼─────────┼───────>│           │             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │        │ObjectCreated           │            │         │       │
 │        │         │        │   Event    │             │            │         │       │
 │        │         │        ├───────────>│             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │        │           │ Invoke      │            │         │       │
 │        │         │        │           │ Video       │            │         │       │
 │        │         │        │           │ Ingest      │            │         │       │
 │        │         │<───────┼───────────┤             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │ Update │           │             │            │         │       │
 │        │         │ Status │           │             │            │         │       │
 │        │         │PROCESSING          │             │            │         │       │
 │        │         ├────────┼───────────┼─────────────┼────────────┼────────>│       │
 │        │         │        │           │             │            │         │       │
 │        │         │ Create │           │             │            │         │       │
 │        │         │MediaConvert        │             │            │         │       │
 │        │         │  Job   │           │             │            │         │       │
 │        │         ├────────┼───────────┼────────────>│            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │        │           │             │[Transcode] │         │       │
 │        │         │        │           │             │  Multiple  │         │       │
 │        │         │        │           │             │ Qualities  │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │        │           │    Job      │            │         │       │
 │        │         │        │           │  Complete   │            │         │       │
 │        │         │        │           │    Event    │            │         │       │
 │        │         │        │           │<────────────┤            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │        │           │ Invoke      │            │         │       │
 │        │         │        │           │ Transcode   │            │         │       │
 │        │         │        │           │ Complete    │            │         │       │
 │        │         │<───────┼───────────┤             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │ Upload │           │             │            │         │       │
 │        │         │Renditions          │             │            │         │       │
 │        │         ├───────>│           │             │            │         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │ Update │           │             │            │         │       │
 │        │         │ Status │           │             │            │         │       │
 │        │         │  READY │           │             │            │         │       │
 │        │         ├────────┼───────────┼─────────────┼────────────┼────────>│       │
 │        │         │        │           │             │            │         │       │
 │        │         │Invalidate          │             │            │         │       │
 │        │         │CloudFront          │             │            │         │       │
 │        │         │  Cache │           │             │            │         │       │
 │        │         ├────────┼───────────┼─────────────┼───────────>│         │       │
 │        │         │        │           │             │            │         │       │
 │        │         │ Send   │           │             │            │         │       │
 │        │         │Notification        │             │            │         │       │
 │        │         ├────────┼───────────┼─────────────┼────────────┼─────────┼──────>│
 │        │         │        │           │             │            │         │       │
 │ Receive│         │        │           │             │            │         │       │
 │ Notification     │        │           │             │            │         │       │
 │<───────┼─────────┼────────┼───────────┼─────────────┼────────────┼─────────┼───────┤
```

---

## 6. Deployment Architecture

### Multi-Environment Deployment

```
┌──────────────────────────────────────────────────────────────────────┐
│                        GITHUB REPOSITORY                              │
│                                                                       │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐                │
│  │   main     │  │  feature/*  │  │   release/*  │                │
│  │  branch    │  │  branches   │  │   branches   │                │
│  └─────┬──────┘  └──────┬──────┘  └──────┬───────┘                │
│        │                │                 │                         │
└────────┼────────────────┼─────────────────┼──────────────────────────┘
         │                │                 │
         │Push            │Push             │Tag v*
         │                │PR               │
         ▼                ▼                 ▼
┌────────────────────────────────────────────────────────────────────────┐
│                         GITHUB ACTIONS CI/CD                           │
│                                                                        │
│  ┌───────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │   Test Workflow   │  │Staging Deployment│  │ Prod Deployment  │  │
│  │  (All Pushes/PRs) │  │  (Push to main)  │  │   (Tag push)     │  │
│  │                   │  │                  │  │                  │  │
│  │ • Lint            │  │ • Build          │  │ • Build          │  │
│  │ • Type Check      │  │ • Test           │  │ • Full Tests     │  │
│  │ • Unit Tests      │  │ • Deploy Staging │  │ • Deploy Prod    │  │
│  │ • Integration     │  │ • Smoke Tests    │  │ • Smoke Tests    │  │
│  │ • Coverage        │  │                  │  │ • Create Release │  │
│  └───────────────────┘  └──────┬───────────┘  └────────┬─────────┘  │
│                                 │                       │             │
└─────────────────────────────────┼───────────────────────┼─────────────┘
                                  │                       │
                                  ▼                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          AWS ENVIRONMENTS                                │
│                                                                          │
│  ┌───────────────────────┐  ┌──────────────────────────────────────┐  │
│  │   DEVELOPMENT (dev)   │  │      STAGING (staging)                │  │
│  │                       │  │                                        │  │
│  │ • LocalStack          │  │ • Full AWS Services                   │  │
│  │ • Local DynamoDB      │  │ • Pre-production Testing              │  │
│  │ • Docker Compose      │  │ • Auto-deploy from main               │  │
│  │ • Manual Testing      │  │ • Automated Tests                     │  │
│  └───────────────────────┘  └──────────────────────────────────────┘  │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │             PRODUCTION (prod)                                     │  │
│  │                                                                   │  │
│  │ • Full AWS Services                                              │  │
│  │ • Multi-AZ Deployment                                            │  │
│  │ • Auto-scaling Enabled                                           │  │
│  │ • CloudWatch Alarms                                              │  │
│  │ • WAF + Shield (DDoS)                                            │  │
│  │ • Deploy on version tags (v*)                                    │  │
│  │ • Require manual approval                                        │  │
│  │ • Blue/Green Deployment                                          │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

### Regional Deployment

```
┌───────────────────────────────────────────────────────────────────────┐
│                         GLOBAL DEPLOYMENT                              │
│                                                                        │
│  ┌──────────────────┐                                                │
│  │   Route 53       │     DNS with Latency-based Routing             │
│  │  (Global DNS)    │                                                │
│  └────────┬─────────┘                                                │
│           │                                                           │
│           ├────────────────────┬────────────────────┐                │
│           │                    │                    │                │
│           ▼                    ▼                    ▼                │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐     │
│  │  us-east-1      │  │  eu-west-1      │  │  ap-southeast-1 │     │
│  │  (N. Virginia)  │  │  (Ireland)      │  │  (Singapore)    │     │
│  │                 │  │                 │  │                 │     │
│  │ • CloudFront    │  │ • CloudFront    │  │ • CloudFront    │     │
│  │ • AppSync       │  │ • AppSync       │  │ • AppSync       │     │
│  │ • API Gateway   │  │ • API Gateway   │  │ • API Gateway   │     │
│  │ • Lambda        │  │ • Lambda        │  │ • Lambda        │     │
│  │ • DynamoDB      │  │ • DynamoDB      │  │ • DynamoDB      │     │
│  │   (Global Tables)   │   (Replica)    │  │   (Replica)     │     │
│  │ • S3 + Replication │ • S3            │  │ • S3            │     │
│  │ • ElastiCache   │  │ • ElastiCache   │  │ • ElastiCache   │     │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘     │
│                                                                        │
│  Primary Region         Secondary Regions                             │
│  (Read/Write)          (Read/Write with Replication)                  │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Summary

This document provides visual representations of:

✅ **System Architecture** - Complete AWS infrastructure layout  
✅ **Data Flow Diagrams** - How data moves through the system  
✅ **Database Design** - DynamoDB schema & access patterns  
✅ **Component Diagrams** - Domain layer organization  
✅ **Sequence Diagrams** - Temporal interactions  
✅ **Deployment Architecture** - Multi-environment & regional setup  

For more details, refer to:

- [Project Summary](./PROJECT_SUMMARY.md)
- [API Endpoints](./API_ENDPOINTS.md)
- [Testing Guide](./TESTING_COMMANDS.md)
- [Deployment Guide](./DEPLOYMENT_COMMANDS.md)
