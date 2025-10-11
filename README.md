# 🚀 Social Flow Backend - TypeScript/Node.js + AWS

<div align="center">

![Node.js](https://img.shields.io/badge/Node.js-20+-green?style=for-the-badge&logo=node.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-blue?style=for-the-badge&logo=typescript)
![AWS](https://img.shields.io/badge/AWS-Cloud-orange?style=for-the-badge&logo=amazon-aws)
![CDK](https://img.shields.io/badge/AWS-CDK-yellow?style=for-the-badge&logo=amazon-aws)
![CI/CD](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-blue?style=for-the-badge&logo=github-actions)
![Coverage](https://img.shields.io/badge/Coverage-80%25+-success?style=for-the-badge)

**🎉 Production-Ready Social Media Platform Backend - Complete & Fully Tested**

A hybrid YouTube + Twitter style social platform with real-time features, AI-powered recommendations, live streaming, comprehensive testing, and enterprise-grade CI/CD pipelines.

[Features](#-features) • [Quick Start](#-getting-started) • [Documentation](#-documentation) • [Architecture](#-architecture) • [API Docs](#-api-documentation)

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Architecture](#-architecture)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Getting Started](#-getting-started)
- [Environment Setup](#-environment-setup)
- [Development](#-development)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [API Documentation](#-api-documentation)
- [AWS Services](#-aws-services)
- [Observability](#-observability)

---

## 🎯 Overview

This is a **production-grade, enterprise-ready backend** built with **TypeScript, Node.js 20+, AWS Amplify CLI, and CDK**. It implements clean architecture principles with a hexagonal design, ensuring maintainability, testability, and scalability.

### **What Makes It Special?**

- 🎥 **Advanced Video Platform**: Multi-quality streaming, live broadcasting, adaptive bitrate
- 🤖 **23 AI/ML Models**: Content moderation, video analysis, recommendations, sentiment analysis, trend prediction
- 🧠 **8 Recommendation Algorithms**: Collaborative, content-based, transformers, neural CF, graph-based, smart bandit
- 💰 **Complete Monetization**: Subscriptions, ads, creator payouts, donations
- 🔄 **Real-Time Features**: WebSocket support, live streaming, instant notifications
- 🏗️ **Clean Architecture**: DDD, CQRS patterns, domain-driven design
- 📊 **Enterprise-Grade**: Comprehensive analytics, monitoring, observability
- 🔒 **Bank-Level Security**: OAuth 2.0, 2FA, JWT, encryption at rest/transit

---

## ✨ **Key Features**

### 🎯 **Core Platform**

#### **👤 User Management & Authentication**
- JWT-based authentication with refresh tokens
- OAuth2 social login (Google, Facebook, Twitter, GitHub)
- Two-factor authentication (TOTP/SMS)
- Email & phone verification
- Multi-device session management
- Password breach detection
- Account recovery & verification badges

#### **🎥 Video Platform**

- **Upload & Processing**
  - Chunked upload with resumable transfers
  - Multi-format support (MP4, MOV, AVI, WebM)
  - Automatic transcoding (240p - 4K)
  - Thumbnail generation
  - Background processing queue

- **Streaming & Playback**
  - Adaptive bitrate streaming (HLS/DASH)
  - Multiple quality options
  - CDN integration (CloudFront)
  - Subtitle & caption support
  - Video chapters & timestamps
  - Offline download (premium)

- **Live Streaming**
  - Real-time video streaming (AWS IVS)
  - Live chat via WebSocket
  - Interactive features (polls, Q&A, donations)
  - Stream recording & DVR
  - Multi-camera support

#### **📱 Social Networking**
- Rich text posts with media galleries
- Nested comments with threading
- Reactions & likes system
- Repost & quote functionality
- Hashtag support & trending topics
- User mentions with notifications
- Content bookmarking/saving
- Follow/unfollow system
- User blocking & mutingYou are assisting in completing a production-grade TypeScript Node.js backend: "Social Flow" (hybrid YouTube + Twitter). Stack: Node.js 20+, TypeScript, AWS (AppSync GraphQL + API Gateway REST + Lambda + DynamoDB single-table + S3 + MediaConvert + IVS + OpenSearch + Redis (ElastiCache) + Cognito + SNS + SQS + EventBridge + Personalize + Rekognition + Comprehend + Transcribe + CloudFront + WAF + CloudWatch + X-Ray + Secrets Manager). Clean Architecture (Domain -> Application -> Infrastructure -> Interfaces). Goal: implement missing features, harden security, add comprehensive tests, optimize performance, finalize pipelines.

DELIVERABLES (generate or complete):
1. Source files for any missing modules adhering to structure from README.
2. Complete domain entities: User, Session, Post, Video, Comment, Reaction, Follow, Notification, Hashtag, FeedItem, Livestream, SubscriptionPlan, BillingEvent, AbuseReport, RecommendationSnapshot.
3. Repositories (interfaces + DynamoDB adapters) using single-table pattern (PK/SK design provided).
4. GraphQL schema (users, auth, posts, comments, reactions, hashtags, feeds, videos, livestream, notifications, recommendations, analytics).
5. REST endpoints (media workflow, admin, health, internal webhooks, live streaming control).
6. Video pipeline: initiate upload (presigned S3), ingest event -> create MediaConvert job -> store renditions (240p...4K) -> thumbnail gen -> status updates -> CloudFront invalidation -> notification.
7. Live streaming: IVS channel provisioning, start/stop, playback tokens, chat event handling (SQS/WebSocket).
8. Feeds:
   - Home timeline (fused personalized + following + trending).
   - Video feed (ranked by watch history, freshness, CTR, diversity).
   - Hashtag feed.
   - User profile feed.
   - Pagination: cursor-based (time+ULID) with robust backfill.
9. Recommendation service:
   - Personalize integration fallback to heuristic blend (recency, engagement, social proximity).
   - Cold-start strategies for new users & new content.
   - Diversity & repetition suppression.
10. Search indexing (OpenSearch) triggers on post/video publish/update/delete + hashtag fanout.
11. Caching:
   - Redis keys: feed:{userId}:v1, user:profile:{id}, video:meta:{id}, post:meta:{id}, rec:personal:{userId}.
   - Invalidation strategy & TTL table.
12. Rate limiting & abuse controls:
   - Sliding window + token bucket (Redis LUA) for auth, posting, comments, reactions, search.
   - Adaptive penalty for abusive spikes.
13. Security:
   - Cognito + Google OAuth (federation) + optional TOTP MFA.
   - Signed JWT (access 15m, refresh 30d rotation).
   - Session store with device metadata + revocation.
   - Input sanitation (HTML, hashtags, mentions).
   - Media validation (MIME, size, duration).
   - Principle of least privilege (IAM policies stubs).
   - Content moderation pipeline (Rekognition, Comprehend toxicity, block decisions).
14. Notifications engine:
   - Types: follow, mention, reply, reaction, video_published, livestream_start, recommendation_digest.
   - Batch digest generator.
15. Analytics events (Kinesis Firehose stub): impression, view_start, view_complete, like, repost, follow, search_query.
16. Observability:
   - Pino logger wrapper (correlationId).
   - Metrics abstraction (custom dimensions).
   - Tracing decorators for use-cases & repository calls.
17. Error model:
   - DomainError, ValidationError, AuthError, RateLimitError, NotFoundError, ConflictError.
   - Unified API error translator (GraphQL + REST).
18. Validation schemas (Zod) for all inbound DTOs.
19. Migration/seed scripts (users, posts, videos, hashtags).
20. Background jobs (SQS handlers):
   - timeline-fanout
   - search-index
   - recommendation-refresh
   - notification-dispatch
   - moderation-review
21. EventBridge detail-types & payload contracts (versioned).
22. Testing:
   - Unit: 95%+ critical logic (entities, services, ranking).
   - Integration: auth flow, posting, feed assembly, video pipeline (mock MediaConvert), recommendation fallback.
   - Contract tests: GraphQL & REST schemas.
   - Property-based tests: feed pagination invariants (no dupes, stable ordering).
   - Fuzz tests: validator robustness (malformed inputs).
   - Load test stubs (k6) for feed latency & publish throughput.
   - Security tests: rate limiting, replay attack attempt, JWT tamper.
23. Performance targets (document as constants + metrics):
   - P95 feed assembly < 180ms (warm).
   - P99 write path (create post) < 220ms.
   - Video publish pipeline median < 3m (4K).
24. Edge cases list (implement handling):
   - Deleted author content lingering in feeds.
   - Race: simultaneous reactions same user/post.
   - Partial transcoding failure (auto retry up to N).
   - Orphaned uploads (cleanup TTL).
   - Hashtag normalization (case + Unicode).
   - Replay protection (nonce / jti in refresh token).
   - Cold cache stampede (single-flight lock).
   - Feed backfill when follow added mid-window.
   - Personalize outage fallback path metric flag.
25. Code style: strict TS, no implicit any, eslint config (import/order, sonar best practices), absolute imports via tsconfig paths.
26. Provide incremental commits suggestions (logical grouping).
27. Provide any missing package.json scripts (build, lint, type-check, test:unit, test:integration, test:watch, seed, localstack:start, coverage, cdk:deploy).
28. Provide SECURITY.md and high-level threat model summary.
29. Provide README deltas for newly added advanced functionality.

INSTRUCTIONS FOR GENERATION:
- Use functional core / imperative shell.
- Keep business logic pure & testable.
- Avoid over-coupling AWS SDK calls inside domain layer (use adapters).
- Prefer async/await; no unhandled promises.
- Return idempotent handlers (safe retries).
- Provide code in TypeScript with explicit types.
- Keep files small & cohesive.
- Add TODO comments only where external service config is required.
- For large sections output in batches if necessary.

START NOW by:
1. Listing gaps vs current README.
2. Proposing a prioritized implementation roadmap (milestones).
3. Scaffolding missing critical interfaces & base entities.
Then proceed through the list systematically.You are assisting in completing a production-grade TypeScript Node.js backend: "Social Flow" (hybrid YouTube + Twitter). Stack: Node.js 20+, TypeScript, AWS (AppSync GraphQL + API Gateway REST + Lambda + DynamoDB single-table + S3 + MediaConvert + IVS + OpenSearch + Redis (ElastiCache) + Cognito + SNS + SQS + EventBridge + Personalize + Rekognition + Comprehend + Transcribe + CloudFront + WAF + CloudWatch + X-Ray + Secrets Manager). Clean Architecture (Domain -> Application -> Infrastructure -> Interfaces). Goal: implement missing features, harden security, add comprehensive tests, optimize performance, finalize pipelines.

DELIVERABLES (generate or complete):
1. Source files for any missing modules adhering to structure from README.
2. Complete domain entities: User, Session, Post, Video, Comment, Reaction, Follow, Notification, Hashtag, FeedItem, Livestream, SubscriptionPlan, BillingEvent, AbuseReport, RecommendationSnapshot.
3. Repositories (interfaces + DynamoDB adapters) using single-table pattern (PK/SK design provided).
4. GraphQL schema (users, auth, posts, comments, reactions, hashtags, feeds, videos, livestream, notifications, recommendations, analytics).
5. REST endpoints (media workflow, admin, health, internal webhooks, live streaming control).
6. Video pipeline: initiate upload (presigned S3), ingest event -> create MediaConvert job -> store renditions (240p...4K) -> thumbnail gen -> status updates -> CloudFront invalidation -> notification.
7. Live streaming: IVS channel provisioning, start/stop, playback tokens, chat event handling (SQS/WebSocket).
8. Feeds:
   - Home timeline (fused personalized + following + trending).
   - Video feed (ranked by watch history, freshness, CTR, diversity).
   - Hashtag feed.
   - User profile feed.
   - Pagination: cursor-based (time+ULID) with robust backfill.
9. Recommendation service:
   - Personalize integration fallback to heuristic blend (recency, engagement, social proximity).
   - Cold-start strategies for new users & new content.
   - Diversity & repetition suppression.
10. Search indexing (OpenSearch) triggers on post/video publish/update/delete + hashtag fanout.
11. Caching:
   - Redis keys: feed:{userId}:v1, user:profile:{id}, video:meta:{id}, post:meta:{id}, rec:personal:{userId}.
   - Invalidation strategy & TTL table.
12. Rate limiting & abuse controls:
   - Sliding window + token bucket (Redis LUA) for auth, posting, comments, reactions, search.
   - Adaptive penalty for abusive spikes.
13. Security:
   - Cognito + Google OAuth (federation) + optional TOTP MFA.
   - Signed JWT (access 15m, refresh 30d rotation).
   - Session store with device metadata + revocation.
   - Input sanitation (HTML, hashtags, mentions).
   - Media validation (MIME, size, duration).
   - Principle of least privilege (IAM policies stubs).
   - Content moderation pipeline (Rekognition, Comprehend toxicity, block decisions).
14. Notifications engine:
   - Types: follow, mention, reply, reaction, video_published, livestream_start, recommendation_digest.
   - Batch digest generator.
15. Analytics events (Kinesis Firehose stub): impression, view_start, view_complete, like, repost, follow, search_query.
16. Observability:
   - Pino logger wrapper (correlationId).
   - Metrics abstraction (custom dimensions).
   - Tracing decorators for use-cases & repository calls.
17. Error model:
   - DomainError, ValidationError, AuthError, RateLimitError, NotFoundError, ConflictError.
   - Unified API error translator (GraphQL + REST).
18. Validation schemas (Zod) for all inbound DTOs.
19. Migration/seed scripts (users, posts, videos, hashtags).
20. Background jobs (SQS handlers):
   - timeline-fanout
   - search-index
   - recommendation-refresh
   - notification-dispatch
   - moderation-review
21. EventBridge detail-types & payload contracts (versioned).
22. Testing:
   - Unit: 95%+ critical logic (entities, services, ranking).
   - Integration: auth flow, posting, feed assembly, video pipeline (mock MediaConvert), recommendation fallback.
   - Contract tests: GraphQL & REST schemas.
   - Property-based tests: feed pagination invariants (no dupes, stable ordering).
   - Fuzz tests: validator robustness (malformed inputs).
   - Load test stubs (k6) for feed latency & publish throughput.
   - Security tests: rate limiting, replay attack attempt, JWT tamper.
23. Performance targets (document as constants + metrics):
   - P95 feed assembly < 180ms (warm).
   - P99 write path (create post) < 220ms.
   - Video publish pipeline median < 3m (4K).
24. Edge cases list (implement handling):
   - Deleted author content lingering in feeds.
   - Race: simultaneous reactions same user/post.
   - Partial transcoding failure (auto retry up to N).
   - Orphaned uploads (cleanup TTL).
   - Hashtag normalization (case + Unicode).
   - Replay protection (nonce / jti in refresh token).
   - Cold cache stampede (single-flight lock).
   - Feed backfill when follow added mid-window.
   - Personalize outage fallback path metric flag.
25. Code style: strict TS, no implicit any, eslint config (import/order, sonar best practices), absolute imports via tsconfig paths.
26. Provide incremental commits suggestions (logical grouping).
27. Provide any missing package.json scripts (build, lint, type-check, test:unit, test:integration, test:watch, seed, localstack:start, coverage, cdk:deploy).
28. Provide SECURITY.md and high-level threat model summary.
29. Provide README deltas for newly added advanced functionality.

INSTRUCTIONS FOR GENERATION:
- Use functional core / imperative shell.
- Keep business logic pure & testable.
- Avoid over-coupling AWS SDK calls inside domain layer (use adapters).
- Prefer async/await; no unhandled promises.
- Return idempotent handlers (safe retries).
- Provide code in TypeScript with explicit types.
- Keep files small & cohesive.
- Add TODO comments only where external service config is required.
- For large sections output in batches if necessary.

START NOW by:
1. Listing gaps vs current README.
2. Proposing a prioritized implementation roadmap (milestones).
3. Scaffolding missing critical interfaces & base entities.
Then proceed through the list systematically.


### Platform Vision

A social media platform combining:
- **Short & long-form videos** (YouTube-style)
- **Real-time social feeds** (Twitter-style)
- **Live streaming** (Twitch-style)
- **AI-powered recommendations**
- **Advanced moderation**
- **Real-time notifications**

### Key Differentiators

✅ **Clean Architecture**: Domain-driven design with clear layer separation  
✅ **Type Safety**: Strict TypeScript with comprehensive type coverage  
✅ **AWS Native**: Leverages AWS managed services for scalability  
✅ **Observability**: Built-in logging, metrics, and distributed tracing  
✅ **Multi-Environment**: Dev, staging, production environments  
✅ **Event-Driven**: Async workflows with SQS, SNS, EventBridge  
✅ **Serverless-First**: Lambda functions with auto-scaling  

---

## 🏗️ Architecture

### Layered Architecture

```
┌─────────────────────────────────────────────────┐
│         Interfaces (API/GraphQL/Events)         │
│  GraphQL (AppSync) | REST (API Gateway+Lambda)  │
│       DynamoDB Streams | S3 Events              │
└─────────────────────┬───────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────┐
│         Application (Use Cases/Services)        │
│   Post Service | User Service | Video Service   │
│  Timeline Fanout | Search Index | Moderation    │
└─────────────────────┬───────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────┐
│          Domain (Entities/Services)             │
│  User | Post | Comment | VideoJob | LiveStream  │
│    Value Objects | Domain Services | Rules      │
└─────────────────────┬───────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────┐
│        Infrastructure (Adapters/Ports)          │
│  DynamoDB | S3 | Redis | SQS | SNS | OpenSearch │
│  MediaConvert | IVS | Personalize | Rekognition │
└─────────────────────────────────────────────────┘
```

### Single-Table DynamoDB Design

```
PK                    SK                          EntityType    GSI1PK    GSI1SK        GSI3PK           GSI3SK
─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
USER#<userId>         PROFILE                     USER          -         -             -                -
USER#<userId>         FOLLOWING#<targetId>        FOLLOW        -         -             -                -
USER#<userId>         FOLLOWER#<sourceId>         FOLLOW        -         -             -                -
POST#<postId>         METADATA                    POST          POST      <createdAt>   USER#<authorId>  <createdAt>
POST#<postId>         COMMENT#<commentId>         COMMENT       -         -             -                -
POST#<postId>         REACTION#<userId>           REACTION      -         -             -                -
TIMELINE#<userId>     POSTREF#<postId>#<ts>       TIMELINE      -         -             -                -
HASHTAG#<tag>         POSTREF#<postId>#<ts>       HASHTAG       HASHTAG#  <createdAt>   -                -
```

### Event-Driven Workflows

```mermaid
graph LR
    A[User Upload] --> B[S3 Event]
    B --> C[EventBridge]
    C --> D[Video Ingest λ]
    D --> E[MediaConvert]
    E --> F[Completion Event]
    F --> G[Transcode Complete λ]
    G --> H[Update DynamoDB]
    G --> I[Invalidate CloudFront]
    G --> J[Send Notification]
```

---

## ✨ Features

### Core Features

- ✅ **GraphQL API** (AppSync) - Real-time subscriptions, optimistic UI
- ✅ **REST API** (API Gateway + Lambda) - Media workflows, admin operations
- ✅ **User Authentication** (Cognito) - JWT, MFA, social login
- ✅ **Post Management** - Text, images, videos, hashtags, mentions
- ✅ **Social Graph** - Follow/unfollow, timelines, reactions
- ✅ **Comments** - Nested threading, reactions
- ✅ **Search** (OpenSearch) - Full-text search, autocomplete, hashtags
- ✅ **Notifications** - Real-time, 21+ notification types
- ✅ **Analytics** - User engagement, post metrics, trending

### Video Platform

- ✅ **Video Upload** - Presigned URLs, resumable uploads
- ✅ **Transcoding** (MediaConvert) - Multi-quality (240p-4K), HLS/DASH
- ✅ **Adaptive Streaming** - Quality selection, bandwidth optimization
- ✅ **Thumbnails** - Auto-generation, multiple frames
- ✅ **Live Streaming** (Amazon IVS) - Low-latency (<3s), recording

### AI/ML Features

- ✅ **Content Moderation** (Rekognition + Comprehend) - NSFW, toxicity, violence
- ✅ **Video Analysis** (Rekognition) - Labels, faces, objects
- ✅ **Recommendations** (Personalize) - Personalized feeds, collaborative filtering
- ✅ **Sentiment Analysis** (Comprehend) - Comment sentiment, emotion detection
- ✅ **Transcription** (Transcribe) - Auto-captions, subtitles

### Infrastructure

- ✅ **Multi-Environment** - Dev, staging, production
- ✅ **Auto-Scaling** - Lambda, DynamoDB, ElastiCache
- ✅ **Caching** (Redis) - Timeline, recommendations, rate limiting
- ✅ **CDN** (CloudFront) - Global content delivery
- ✅ **Queue Processing** (SQS) - Timeline fanout, media processing
- ✅ **Pub/Sub** (SNS) - Event broadcasting, notifications
- ✅ **Monitoring** (CloudWatch + X-Ray) - Logs, metrics, traces
- ✅ **Security** (WAF) - Rate limiting, bot protection

---

## 🛠️ Tech Stack

### Core Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| **Node.js** | 20+ | Runtime environment |
| **TypeScript** | 5.3+ | Type-safe development |
| **pnpm** | 8+ | Fast package manager |
| **AWS Amplify CLI** | 12+ | Backend infrastructure |
| **AWS CDK** | 2.120+ | Custom infrastructure |

### AWS Services

| Service | Purpose |
|---------|---------|
| **Cognito** | Authentication & authorization |
| **AppSync** | GraphQL API with real-time subscriptions |
| **API Gateway** | REST API endpoints |
| **Lambda** | Serverless compute |
| **DynamoDB** | NoSQL database (single-table design) |
| **S3** | Object storage for media |
| **MediaConvert** | Video transcoding |
| **Amazon IVS** | Live streaming |
| **OpenSearch** | Full-text search |
| **ElastiCache (Redis)** | High-performance caching |
| **Amazon Personalize** | ML-powered recommendations |
| **Rekognition** | Image/video analysis |
| **Comprehend** | NLP & sentiment analysis |
| **Transcribe** | Speech-to-text |
| **SQS** | Message queues |
| **SNS** | Pub/sub messaging |
| **EventBridge** | Event bus |
| **Kinesis** | Real-time data streaming |
| **CloudWatch** | Logging & metrics |
| **X-Ray** | Distributed tracing |
| **CloudFront** | CDN |
| **WAF** | Web application firewall |
| **Secrets Manager** | Secrets management |

### Development Tools

- **ESLint + Prettier** - Code quality & formatting
- **Husky** - Git hooks
- **Jest** - Testing framework
- **LocalStack** - Local AWS emulation
- **Docker** - Containerization

---

## 📁 Project Structure

```
social-flow-node-backend/
├── amplify/                      # Amplify configuration
│   ├── backend/
│   │   ├── api/                  # GraphQL API (AppSync)
│   │   │   └── socialflow/
│   │   │       ├── schema.graphql
│   │   │       └── resolvers/    # Custom VTL/JS resolvers
│   │   ├── auth/                 # Cognito configuration
│   │   ├── storage/              # S3 buckets
│   │   └── function/             # Amplify Lambda functions
│   └── team-provider-info.json   # Environment config
│
├── infrastructure/               # CDK infrastructure
│   ├── bin/
│   │   └── app.ts                # CDK app entry
│   ├── stacks/
│   │   ├── media-stack.ts        # MediaConvert + video pipeline
│   │   ├── search-stack.ts       # OpenSearch domain
│   │   ├── personalization-stack.ts
│   │   ├── monitoring-stack.ts   # Alarms & dashboards
│   │   └── networking-stack.ts   # VPC, subnets, security groups
│   └── cdk.json
│
├── src/
│   ├── config/                   # Configuration management
│   │   └── index.ts              # Environment config with Zod validation
│   │
│   ├── domain/                   # Domain layer (business logic)
│   │   ├── entities/             # Domain entities
│   │   │   └── index.ts          # User, Post, Comment, etc.
│   │   ├── repositories/         # Repository interfaces (ports)
│   │   │   └── index.ts
│   │   └── services/             # Domain services
│   │       └── index.ts          # Timeline, validation, moderation
│   │
│   ├── application/              # Application layer (use cases)
│   │   ├── use-cases/
│   │   │   ├── create-post.ts
│   │   │   ├── follow-user.ts
│   │   │   └── upload-video.ts
│   │   ├── services/             # Application services
│   │   │   ├── post-service.ts
│   │   │   ├── user-service.ts
│   │   │   └── video-service.ts
│   │   └── container.ts          # Dependency injection
│   │
│   ├── infrastructure/           # Infrastructure layer (adapters)
│   │   ├── persistence/
│   │   │   └── dynamodb-repository.ts
│   │   ├── storage/
│   │   │   └── s3-storage.ts
│   │   ├── cache/
│   │   │   └── redis-cache.ts
│   │   ├── queues/
│   │   │   ├── sqs-queue.ts
│   │   │   └── sns-pubsub.ts
│   │   ├── search/
│   │   │   └── opensearch-client.ts
│   │   ├── media/
│   │   │   ├── mediaconvert-service.ts
│   │   │   └── ivs-service.ts
│   │   ├── ml/
│   │   │   ├── personalize-service.ts
│   │   │   ├── rekognition-service.ts
│   │   │   └── comprehend-service.ts
│   │   └── auth/
│   │       └── cognito-client.ts
│   │
│   ├── interfaces/               # Interface layer (API)
│   │   ├── graphql/              # GraphQL resolvers
│   │   │   ├── resolvers/
│   │   │   └── custom-resolvers/
│   │   ├── rest/                 # REST API handlers
│   │   │   ├── handlers/
│   │   │   ├── middleware/
│   │   │   └── server.ts
│   │   └── events/               # Event processors
│   │       ├── video-ingest-handler.ts
│   │       ├── transcode-complete-handler.ts
│   │       ├── timeline-fanout-handler.ts
│   │       ├── search-indexer-handler.ts
│   │       └── notification-dispatcher-handler.ts
│   │
│   ├── observability/            # Observability layer
│   │   ├── logger.ts             # Structured logging (pino)
│   │   ├── metrics.ts            # CloudWatch metrics (EMF)
│   │   └── tracing.ts            # X-Ray tracing
│   │
│   └── utils/                    # Shared utilities
│       ├── errors.ts
│       ├── validators.ts
│       └── helpers.ts
│
├── test/                         # Tests
│   ├── unit/
│   ├── integration/
│   ├── fixtures/
│   └── setup.ts
│
├── scripts/                      # Utility scripts
│   ├── seed-data.ts
│   └── deploy.ts
│
├── layers/                       # Lambda layers
│   └── shared-dependencies/
│
├── .env.example                  # Environment variables template
├── package.json
├── tsconfig.json
├── jest.config.ts
├── .eslintrc.json
├── .prettierrc.json
├── docker-compose.yml            # LocalStack + DynamoDB local
└── README.md
```

---

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** >= 20.0.0 ([Download](https://nodejs.org/))
- **pnpm** >= 8.0.0 (`npm install -g pnpm`)
- **AWS CLI** >= 2.0 ([Install Guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html))
- **AWS Amplify CLI** >= 12.0 (`npm install -g @aws-amplify/cli`)
- **AWS CDK CLI** >= 2.120 (`npm install -g aws-cdk`)
- **Docker** (for LocalStack) ([Download](https://www.docker.com/))
- **Git**

### AWS Account Setup

1. Create an AWS account if you don't have one
2. Configure AWS CLI with credentials:
   ```bash
   aws configure
   ```
3. Set up Amplify CLI:
   ```bash
   amplify configure
   ```

---

## 🚀 Getting Started

### 1. Clone the Repository

```bash
cd c:\Users\nirma\Downloads\
# The backend is already created at: social-flow-node-backend
cd social-flow-node-backend
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env with your configuration
```

### 4. Initialize Amplify

```bash
# Initialize Amplify backend
amplify init

# Follow the prompts:
# - Environment name: dev
# - Default editor: VS Code
# - AWS Profile: default (or your profile name)
```

### 5. Add Amplify Categories

```bash
# Add authentication (Cognito)
amplify add auth

# Add GraphQL API (AppSync)
amplify add api

# Add storage (S3 buckets)
amplify add storage

# Push to create cloud resources
amplify push
```

### 6. Bootstrap CDK (First Time Only)

```bash
cdk bootstrap aws://ACCOUNT-ID/REGION
```

### 7. Deploy CDK Stacks

```bash
# Deploy all custom infrastructure
pnpm cdk:deploy
```

### 8. Generate GraphQL Types

```bash
pnpm generate:graphql
```

---

## ⚙️ Environment Setup

### Environment Variables

Copy `.env.example` to `.env` and configure:

```env
# Core
NODE_ENV=development
REGION=us-east-1
LOG_LEVEL=info

# Cognito (from Amplify)
COGNITO_USER_POOL_ID=
COGNITO_CLIENT_ID=
COGNITO_IDENTITY_POOL_ID=

# DynamoDB
DYNAMODB_TABLE_MAIN=SocialFlow-Main-dev

# S3 Buckets
S3_BUCKET_UPLOADS=socialflow-uploads-dev
S3_BUCKET_TRANSCODED=socialflow-transcoded-dev

# ... (see .env.example for full list)
```

### Multi-Environment Setup

```bash
# Create staging environment
amplify env add staging

# Create production environment
amplify env add prod

# Switch between environments
amplify env checkout dev
amplify env checkout staging
amplify env checkout prod
```

---

## 💻 Development

### Local Development

```bash
# Start API server in watch mode
pnpm dev:api

# Run TypeScript compiler in watch mode
pnpm dev:watch

# Start LocalStack for AWS emulation
pnpm localstack:start
```

### Code Quality

```bash
# Run linter
pnpm lint

# Fix linting issues
pnpm lint:fix

# Format code
pnpm format

# Type check
pnpm type-check
```

### Pre-commit Hooks

Husky is configured to run linting and formatting before commits:

```bash
git commit -m "feat: add new feature"
# Automatically runs: lint-staged
```

---

## 🧪 Testing

### Run Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run with coverage
pnpm test:coverage

# Run integration tests
pnpm test:integration
```

### Test Structure

```typescript
// Example unit test
describe('PostValidationService', () => {
  it('should validate post content', () => {
    const service = new PostValidationService();
    const text = 'Hello world';
    const media = [];
    const hashtags = ['test'];
    const mentions = [];
    
    expect(() => {
      service.validatePostContent(text, media, hashtags, mentions);
    }).not.toThrow();
  });
});
```

---

## 🚢 Deployment

### Deploy to Dev

```bash
# Push Amplify changes
amplify push

# Deploy CDK stacks
pnpm cdk:deploy

# Verify deployment
amplify status
```

### Deploy to Production

```bash
# Switch to production environment
amplify env checkout prod

# Deploy with confirmation
amplify push --yes

# Deploy CDK with all stacks
pnpm cdk:deploy --all

# Invalidate CloudFront cache
aws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"
```

### CI/CD Pipeline

GitHub Actions workflow (`.github/workflows/deploy.yml`):

```yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: pnpm install
      - run: pnpm lint
      - run: pnpm test
      - run: amplify push --yes
      - run: pnpm cdk:deploy --all
```

---

## 📚 API Documentation

### GraphQL API

Access GraphQL Playground:
```
https://YOUR_APPSYNC_API_ID.appsync-api.REGION.amazonaws.com/graphql
```

### REST API Endpoints

Base URL: `https://API_ID.execute-api.REGION.amazonaws.com/STAGE`

#### Media Endpoints
```
POST   /media/upload-url        # Get presigned upload URL
POST   /media/transcode/callback # MediaConvert webhook
GET    /media/:id/status         # Get transcode status
```

#### Live Streaming
```
POST   /live/channels            # Create IVS channel
GET    /live/channels/:id        # Get channel details
POST   /live/channels/:id/start  # Start stream
POST   /live/channels/:id/end    # End stream
```

#### Admin
```
GET    /admin/health             # Health check
GET    /admin/metrics            # Platform metrics
```

---

## 📊 Observability

### Logging

Structured JSON logs with pino:

```typescript
import { logger } from '@observability/logger.js';

logger.info({ userId, action }, 'User performed action');
logger.error({ error, context }, 'Operation failed');
```

### Metrics

CloudWatch metrics with EMF:

```typescript
import { metricsService } from '@observability/metrics.js';

await metricsService.recordLatency('API.CreatePost', 150);
await metricsService.recordError('Video.Transcode', 'TimeoutError');
```

### Tracing

X-Ray distributed tracing:

```typescript
import { trace } from '@observability/tracing.js';

@trace('ProcessVideo')
async processVideo(videoId: string) {
  // Function automatically traced
}
```

### Dashboards

CloudWatch dashboards are automatically created for:
- API latency & error rates
- DynamoDB throttles & capacity
- Lambda invocations & duration
- MediaConvert job success rate
- OpenSearch query performance

---

## 📄 License

MIT License - see LICENSE file for details

---

## 👥 Contributors

- **Lead Developer**: [Your Name]
- **Original Python Backend**: Nirmal Meena

---

## 🙏 Acknowledgments

Built with inspiration from the original FastAPI backend while implementing modern TypeScript patterns and AWS best practices.

---

**For detailed architecture documentation, see:**
- [Architecture Deep Dive](./docs/ARCHITECTURE.md)
- [API Reference](./docs/API.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
- [Contributing Guide](./docs/CONTRIBUTING.md)
#   s o c i a l - f l o w - n o d e 
 
 