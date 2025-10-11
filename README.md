# 🚀 Social Flow Backend - TypeScript/Node.js + AWS# 🚀 Social Flow Backend - TypeScript/Node.js + AWS



[![Node.js](https://img.shields.io/badge/Node.js-20+-green?style=for-the-badge&logo=node.js)](https://nodejs.org/)<div align="center">

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)

[![AWS](https://img.shields.io/badge/AWS-Cloud-orange?style=for-the-badge&logo=amazon-aws)](https://aws.amazon.com/)![Node.js](https://img.shields.io/badge/Node.js-20+-green?style=for-the-badge&logo=node.js)

[![CDK](https://img.shields.io/badge/AWS-CDK-yellow?style=for-the-badge&logo=amazon-aws)](https://aws.amazon.com/cdk/)![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-blue?style=for-the-badge&logo=typescript)

[![CI/CD](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-blue?style=for-the-badge&logo=github-actions)](https://github.com/features/actions)![AWS](https://img.shields.io/badge/AWS-Cloud-orange?style=for-the-badge&logo=amazon-aws)

[![Coverage](https://img.shields.io/badge/Coverage-85%25+-success?style=for-the-badge)](https://jestjs.io/)![CDK](https://img.shields.io/badge/AWS-CDK-yellow?style=for-the-badge&logo=amazon-aws)

![CI/CD](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-blue?style=for-the-badge&logo=github-actions)

## 🎉 Production-Ready Social Media Platform Backend![Coverage](https://img.shields.io/badge/Coverage-80%25+-success?style=for-the-badge)



> A hybrid YouTube + Twitter style social platform with real-time features, AI-powered recommendations, live streaming, comprehensive testing, and enterprise-grade CI/CD pipelines.**🎉 Production-Ready Social Media Platform Backend - Complete & Fully Tested**



**Quick Links:** [Features](#features) • [Quick Start](#getting-started) • [Documentation](./docs/) • [Architecture](#architecture) • [API Docs](#api-documentation)A hybrid YouTube + Twitter style social platform with real-time features, AI-powered recommendations, live streaming, comprehensive testing, and enterprise-grade CI/CD pipelines.



---[Features](#-features) • [Quick Start](#-getting-started) • [Documentation](#-documentation) • [Architecture](#-architecture) • [API Docs](#-api-documentation)



## 📋 Table of Contents</div>



- [Overview](#overview)---

- [Architecture](#architecture)

- [Features](#features)## 📋 Table of Contents

- [Tech Stack](#tech-stack)

- [Project Structure](#project-structure)- [Overview](#-overview)

- [Prerequisites](#prerequisites)- [Architecture](#-architecture)

- [Getting Started](#getting-started)- [Features](#-features)

- [Environment Setup](#environment-setup)- [Tech Stack](#-tech-stack)

- [Development](#development)- [Project Structure](#-project-structure)

- [Testing](#testing)- [Prerequisites](#-prerequisites)

- [Deployment](#deployment)- [Getting Started](#-getting-started)

- [API Documentation](#api-documentation)- [Environment Setup](#-environment-setup)

- [Observability](#observability)- [Development](#-development)

- [Documentation](#documentation)- [Testing](#-testing)

- [License](#license)- [Deployment](#-deployment)

- [API Documentation](#-api-documentation)

---- [AWS Services](#-aws-services)

- [Observability](#-observability)

## 🎯 Overview

---

This is a **production-grade, enterprise-ready backend** built with **TypeScript, Node.js 20+, AWS Amplify CLI, and CDK**. It implements clean architecture principles with a hexagonal design, ensuring maintainability, testability, and scalability.

## 🎯 Overview

### What Makes It Special?

This is a **production-grade, enterprise-ready backend** built with **TypeScript, Node.js 20+, AWS Amplify CLI, and CDK**. It implements clean architecture principles with a hexagonal design, ensuring maintainability, testability, and scalability.

- 🎥 **Advanced Video Platform**: Multi-quality streaming, live broadcasting, adaptive bitrate

- 🤖 **23 AI/ML Models**: Content moderation, video analysis, recommendations, sentiment analysis, trend prediction### **What Makes It Special?**

- 🧠 **8 Recommendation Algorithms**: Collaborative, content-based, transformers, neural CF, graph-based, smart bandit

- 💰 **Complete Monetization**: Subscriptions, ads, creator payouts, donations- 🎥 **Advanced Video Platform**: Multi-quality streaming, live broadcasting, adaptive bitrate

- 🔄 **Real-Time Features**: WebSocket support, live streaming, instant notifications- 🤖 **23 AI/ML Models**: Content moderation, video analysis, recommendations, sentiment analysis, trend prediction

- 🏗️ **Clean Architecture**: DDD, CQRS patterns, domain-driven design- 🧠 **8 Recommendation Algorithms**: Collaborative, content-based, transformers, neural CF, graph-based, smart bandit

- 📊 **Enterprise-Grade**: Comprehensive analytics, monitoring, observability- 💰 **Complete Monetization**: Subscriptions, ads, creator payouts, donations

- 🔒 **Bank-Level Security**: OAuth 2.0, 2FA, JWT, encryption at rest/transit- 🔄 **Real-Time Features**: WebSocket support, live streaming, instant notifications

- 🏗️ **Clean Architecture**: DDD, CQRS patterns, domain-driven design

### Platform Vision- 📊 **Enterprise-Grade**: Comprehensive analytics, monitoring, observability

- 🔒 **Bank-Level Security**: OAuth 2.0, 2FA, JWT, encryption at rest/transit

A social media platform combining:

---

- **Short & long-form videos** (YouTube-style)

- **Real-time social feeds** (Twitter-style)## ✨ **Key Features**

- **Live streaming** (Twitch-style)

- **AI-powered recommendations**### 🎯 **Core Platform**

- **Advanced moderation**

- **Real-time notifications**#### **👤 User Management & Authentication**

- JWT-based authentication with refresh tokens

### Key Differentiators- OAuth2 social login (Google, Facebook, Twitter, GitHub)

- Two-factor authentication (TOTP/SMS)

- ✅ **Clean Architecture**: Domain-driven design with clear layer separation- Email & phone verification

- ✅ **Type Safety**: Strict TypeScript with comprehensive type coverage- Multi-device session management

- ✅ **AWS Native**: Leverages AWS managed services for scalability- Password breach detection

- ✅ **Observability**: Built-in logging, metrics, and distributed tracing- Account recovery & verification badges

- ✅ **Multi-Environment**: Dev, staging, production environments

- ✅ **Event-Driven**: Async workflows with SQS, SNS, EventBridge#### **🎥 Video Platform**

- ✅ **Serverless-First**: Lambda functions with auto-scaling

- **Upload & Processing**

---  - Chunked upload with resumable transfers

  - Multi-format support (MP4, MOV, AVI, WebM)

## 🏗️ Architecture  - Automatic transcoding (240p - 4K)

  - Thumbnail generation

### Layered Architecture  - Background processing queue



```text- **Streaming & Playback**

┌─────────────────────────────────────────────────┐  - Adaptive bitrate streaming (HLS/DASH)

│         Interfaces (API/GraphQL/Events)         │  - Multiple quality options

│  GraphQL (AppSync) | REST (API Gateway+Lambda)  │  - CDN integration (CloudFront)

│       DynamoDB Streams | S3 Events              │  - Subtitle & caption support

└─────────────────────┬───────────────────────────┘  - Video chapters & timestamps

                      │  - Offline download (premium)

┌─────────────────────▼───────────────────────────┐

│         Application (Use Cases/Services)        │- **Live Streaming**

│   Post Service | User Service | Video Service   │  - Real-time video streaming (AWS IVS)

│  Timeline Fanout | Search Index | Moderation    │  - Live chat via WebSocket

└─────────────────────┬───────────────────────────┘  - Interactive features (polls, Q&A, donations)

                      │  - Stream recording & DVR

┌─────────────────────▼───────────────────────────┐  - Multi-camera support

│          Domain (Entities/Services)             │

│  User | Post | Comment | VideoJob | LiveStream  │#### **📱 Social Networking**

│    Value Objects | Domain Services | Rules      │- Rich text posts with media galleries

└─────────────────────┬───────────────────────────┘- Nested comments with threading

                      │- Reactions & likes system

┌─────────────────────▼───────────────────────────┐- Repost & quote functionality

│        Infrastructure (Adapters/Ports)          │- Hashtag support & trending topics

│  DynamoDB | S3 | Redis | SQS | SNS | OpenSearch │- User mentions with notifications

│  MediaConvert | IVS | Personalize | Rekognition │- Content bookmarking/saving

└─────────────────────────────────────────────────┘- Follow/unfollow system

```- User blocking & mutingYou are assisting in completing a production-grade TypeScript Node.js backend: "Social Flow" (hybrid YouTube + Twitter). Stack: Node.js 20+, TypeScript, AWS (AppSync GraphQL + API Gateway REST + Lambda + DynamoDB single-table + S3 + MediaConvert + IVS + OpenSearch + Redis (ElastiCache) + Cognito + SNS + SQS + EventBridge + Personalize + Rekognition + Comprehend + Transcribe + CloudFront + WAF + CloudWatch + X-Ray + Secrets Manager). Clean Architecture (Domain -> Application -> Infrastructure -> Interfaces). Goal: implement missing features, harden security, add comprehensive tests, optimize performance, finalize pipelines.



### Single-Table DynamoDB DesignDELIVERABLES (generate or complete):

1. Source files for any missing modules adhering to structure from README.

```text2. Complete domain entities: User, Session, Post, Video, Comment, Reaction, Follow, Notification, Hashtag, FeedItem, Livestream, SubscriptionPlan, BillingEvent, AbuseReport, RecommendationSnapshot.

PK                    SK                          EntityType    GSI1PK    GSI1SK        GSI3PK           GSI3SK3. Repositories (interfaces + DynamoDB adapters) using single-table pattern (PK/SK design provided).

────────────────────────────────────────────────────────────────────────────────────────────────────────────────4. GraphQL schema (users, auth, posts, comments, reactions, hashtags, feeds, videos, livestream, notifications, recommendations, analytics).

USER#<userId>         PROFILE                     USER          -         -             -                -5. REST endpoints (media workflow, admin, health, internal webhooks, live streaming control).

USER#<userId>         FOLLOWING#<targetId>        FOLLOW        -         -             -                -6. Video pipeline: initiate upload (presigned S3), ingest event -> create MediaConvert job -> store renditions (240p...4K) -> thumbnail gen -> status updates -> CloudFront invalidation -> notification.

USER#<userId>         FOLLOWER#<sourceId>         FOLLOW        -         -             -                -7. Live streaming: IVS channel provisioning, start/stop, playback tokens, chat event handling (SQS/WebSocket).

POST#<postId>         METADATA                    POST          POST      <createdAt>   USER#<authorId>  <createdAt>8. Feeds:

POST#<postId>         COMMENT#<commentId>         COMMENT       -         -             -                -   - Home timeline (fused personalized + following + trending).

POST#<postId>         REACTION#<userId>           REACTION      -         -             -                -   - Video feed (ranked by watch history, freshness, CTR, diversity).

TIMELINE#<userId>     POSTREF#<postId>#<ts>       TIMELINE      -         -             -                -   - Hashtag feed.

HASHTAG#<tag>         POSTREF#<postId>#<ts>       HASHTAG       HASHTAG#  <createdAt>   -                -   - User profile feed.

```   - Pagination: cursor-based (time+ULID) with robust backfill.

9. Recommendation service:

### Event-Driven Workflows   - Personalize integration fallback to heuristic blend (recency, engagement, social proximity).

   - Cold-start strategies for new users & new content.

```text   - Diversity & repetition suppression.

User Upload → S3 Event → EventBridge → Video Ingest λ10. Search indexing (OpenSearch) triggers on post/video publish/update/delete + hashtag fanout.

    → MediaConvert → Completion Event → Transcode Complete λ11. Caching:

    → Update DynamoDB + Invalidate CloudFront + Send Notification   - Redis keys: feed:{userId}:v1, user:profile:{id}, video:meta:{id}, post:meta:{id}, rec:personal:{userId}.

```   - Invalidation strategy & TTL table.

12. Rate limiting & abuse controls:

---   - Sliding window + token bucket (Redis LUA) for auth, posting, comments, reactions, search.

   - Adaptive penalty for abusive spikes.

## ✨ Features13. Security:

   - Cognito + Google OAuth (federation) + optional TOTP MFA.

### Core Features   - Signed JWT (access 15m, refresh 30d rotation).

   - Session store with device metadata + revocation.

- ✅ **GraphQL API** (AppSync) - Real-time subscriptions, optimistic UI   - Input sanitation (HTML, hashtags, mentions).

- ✅ **REST API** (API Gateway + Lambda) - Media workflows, admin operations   - Media validation (MIME, size, duration).

- ✅ **User Authentication** (Cognito) - JWT, MFA, social login   - Principle of least privilege (IAM policies stubs).

- ✅ **Post Management** - Text, images, videos, hashtags, mentions   - Content moderation pipeline (Rekognition, Comprehend toxicity, block decisions).

- ✅ **Social Graph** - Follow/unfollow, timelines, reactions14. Notifications engine:

- ✅ **Comments** - Nested threading, reactions   - Types: follow, mention, reply, reaction, video_published, livestream_start, recommendation_digest.

- ✅ **Search** (OpenSearch) - Full-text search, autocomplete, hashtags   - Batch digest generator.

- ✅ **Notifications** - Real-time, 21+ notification types15. Analytics events (Kinesis Firehose stub): impression, view_start, view_complete, like, repost, follow, search_query.

- ✅ **Analytics** - User engagement, post metrics, trending16. Observability:

   - Pino logger wrapper (correlationId).

### 👤 User Management & Authentication   - Metrics abstraction (custom dimensions).

   - Tracing decorators for use-cases & repository calls.

- JWT-based authentication with refresh tokens17. Error model:

- OAuth2 social login (Google, Facebook, Twitter, GitHub)   - DomainError, ValidationError, AuthError, RateLimitError, NotFoundError, ConflictError.

- Two-factor authentication (TOTP/SMS)   - Unified API error translator (GraphQL + REST).

- Email & phone verification18. Validation schemas (Zod) for all inbound DTOs.

- Multi-device session management19. Migration/seed scripts (users, posts, videos, hashtags).

- Password breach detection20. Background jobs (SQS handlers):

- Account recovery & verification badges   - timeline-fanout

   - search-index

### 🎥 Video Platform   - recommendation-refresh

   - notification-dispatch

#### Upload & Processing   - moderation-review

21. EventBridge detail-types & payload contracts (versioned).

- Chunked upload with resumable transfers22. Testing:

- Multi-format support (MP4, MOV, AVI, WebM)   - Unit: 95%+ critical logic (entities, services, ranking).

- Automatic transcoding (240p - 4K)   - Integration: auth flow, posting, feed assembly, video pipeline (mock MediaConvert), recommendation fallback.

- Thumbnail generation   - Contract tests: GraphQL & REST schemas.

- Background processing queue   - Property-based tests: feed pagination invariants (no dupes, stable ordering).

   - Fuzz tests: validator robustness (malformed inputs).

#### Streaming & Playback   - Load test stubs (k6) for feed latency & publish throughput.

   - Security tests: rate limiting, replay attack attempt, JWT tamper.

- Adaptive bitrate streaming (HLS/DASH)23. Performance targets (document as constants + metrics):

- Multiple quality options   - P95 feed assembly < 180ms (warm).

- CDN integration (CloudFront)   - P99 write path (create post) < 220ms.

- Subtitle & caption support   - Video publish pipeline median < 3m (4K).

- Video chapters & timestamps24. Edge cases list (implement handling):

- Offline download (premium)   - Deleted author content lingering in feeds.

   - Race: simultaneous reactions same user/post.

#### Live Streaming   - Partial transcoding failure (auto retry up to N).

   - Orphaned uploads (cleanup TTL).

- Real-time video streaming (AWS IVS)   - Hashtag normalization (case + Unicode).

- Live chat via WebSocket   - Replay protection (nonce / jti in refresh token).

- Interactive features (polls, Q&A, donations)   - Cold cache stampede (single-flight lock).

- Stream recording & DVR   - Feed backfill when follow added mid-window.

- Multi-camera support   - Personalize outage fallback path metric flag.

25. Code style: strict TS, no implicit any, eslint config (import/order, sonar best practices), absolute imports via tsconfig paths.

### 📱 Social Networking26. Provide incremental commits suggestions (logical grouping).

27. Provide any missing package.json scripts (build, lint, type-check, test:unit, test:integration, test:watch, seed, localstack:start, coverage, cdk:deploy).

- Rich text posts with media galleries28. Provide SECURITY.md and high-level threat model summary.

- Nested comments with threading29. Provide README deltas for newly added advanced functionality.

- Reactions & likes system

- Repost & quote functionalityINSTRUCTIONS FOR GENERATION:

- Hashtag support & trending topics- Use functional core / imperative shell.

- User mentions with notifications- Keep business logic pure & testable.

- Content bookmarking/saving- Avoid over-coupling AWS SDK calls inside domain layer (use adapters).

- Follow/unfollow system- Prefer async/await; no unhandled promises.

- User blocking & muting- Return idempotent handlers (safe retries).

- Provide code in TypeScript with explicit types.

### 🤖 AI/ML Features- Keep files small & cohesive.

- Add TODO comments only where external service config is required.

- ✅ **Content Moderation** (Rekognition + Comprehend) - NSFW, toxicity, violence- For large sections output in batches if necessary.

- ✅ **Video Analysis** (Rekognition) - Labels, faces, objects

- ✅ **Recommendations** (Personalize) - Personalized feeds, collaborative filteringSTART NOW by:

- ✅ **Sentiment Analysis** (Comprehend) - Comment sentiment, emotion detection1. Listing gaps vs current README.

- ✅ **Transcription** (Transcribe) - Auto-captions, subtitles2. Proposing a prioritized implementation roadmap (milestones).

3. Scaffolding missing critical interfaces & base entities.

### 🔒 Security & InfrastructureThen proceed through the list systematically.You are assisting in completing a production-grade TypeScript Node.js backend: "Social Flow" (hybrid YouTube + Twitter). Stack: Node.js 20+, TypeScript, AWS (AppSync GraphQL + API Gateway REST + Lambda + DynamoDB single-table + S3 + MediaConvert + IVS + OpenSearch + Redis (ElastiCache) + Cognito + SNS + SQS + EventBridge + Personalize + Rekognition + Comprehend + Transcribe + CloudFront + WAF + CloudWatch + X-Ray + Secrets Manager). Clean Architecture (Domain -> Application -> Infrastructure -> Interfaces). Goal: implement missing features, harden security, add comprehensive tests, optimize performance, finalize pipelines.



- ✅ **Multi-Environment** - Dev, staging, productionDELIVERABLES (generate or complete):

- ✅ **Auto-Scaling** - Lambda, DynamoDB, ElastiCache1. Source files for any missing modules adhering to structure from README.

- ✅ **Caching** (Redis) - Timeline, recommendations, rate limiting2. Complete domain entities: User, Session, Post, Video, Comment, Reaction, Follow, Notification, Hashtag, FeedItem, Livestream, SubscriptionPlan, BillingEvent, AbuseReport, RecommendationSnapshot.

- ✅ **CDN** (CloudFront) - Global content delivery3. Repositories (interfaces + DynamoDB adapters) using single-table pattern (PK/SK design provided).

- ✅ **Queue Processing** (SQS) - Timeline fanout, media processing4. GraphQL schema (users, auth, posts, comments, reactions, hashtags, feeds, videos, livestream, notifications, recommendations, analytics).

- ✅ **Pub/Sub** (SNS) - Event broadcasting, notifications5. REST endpoints (media workflow, admin, health, internal webhooks, live streaming control).

- ✅ **Monitoring** (CloudWatch + X-Ray) - Logs, metrics, traces6. Video pipeline: initiate upload (presigned S3), ingest event -> create MediaConvert job -> store renditions (240p...4K) -> thumbnail gen -> status updates -> CloudFront invalidation -> notification.

- ✅ **Security** (WAF) - Rate limiting, bot protection7. Live streaming: IVS channel provisioning, start/stop, playback tokens, chat event handling (SQS/WebSocket).

8. Feeds:

---   - Home timeline (fused personalized + following + trending).

   - Video feed (ranked by watch history, freshness, CTR, diversity).

## 🛠️ Tech Stack   - Hashtag feed.

   - User profile feed.

### Core Technologies   - Pagination: cursor-based (time+ULID) with robust backfill.

9. Recommendation service:

| Technology | Version | Purpose |   - Personalize integration fallback to heuristic blend (recency, engagement, social proximity).

|------------|---------|---------|   - Cold-start strategies for new users & new content.

| **Node.js** | 20+ | Runtime environment |   - Diversity & repetition suppression.

| **TypeScript** | 5.3+ | Type-safe development |10. Search indexing (OpenSearch) triggers on post/video publish/update/delete + hashtag fanout.

| **pnpm** | 8+ | Fast package manager |11. Caching:

| **AWS Amplify CLI** | 12+ | Backend infrastructure |   - Redis keys: feed:{userId}:v1, user:profile:{id}, video:meta:{id}, post:meta:{id}, rec:personal:{userId}.

| **AWS CDK** | 2.120+ | Custom infrastructure |   - Invalidation strategy & TTL table.

12. Rate limiting & abuse controls:

### AWS Services   - Sliding window + token bucket (Redis LUA) for auth, posting, comments, reactions, search.

   - Adaptive penalty for abusive spikes.

| Service | Purpose |13. Security:

|---------|---------|   - Cognito + Google OAuth (federation) + optional TOTP MFA.

| **Cognito** | Authentication & authorization |   - Signed JWT (access 15m, refresh 30d rotation).

| **AppSync** | GraphQL API with real-time subscriptions |   - Session store with device metadata + revocation.

| **API Gateway** | REST API endpoints |   - Input sanitation (HTML, hashtags, mentions).

| **Lambda** | Serverless compute |   - Media validation (MIME, size, duration).

| **DynamoDB** | NoSQL database (single-table design) |   - Principle of least privilege (IAM policies stubs).

| **S3** | Object storage for media |   - Content moderation pipeline (Rekognition, Comprehend toxicity, block decisions).

| **MediaConvert** | Video transcoding |14. Notifications engine:

| **Amazon IVS** | Live streaming |   - Types: follow, mention, reply, reaction, video_published, livestream_start, recommendation_digest.

| **OpenSearch** | Full-text search |   - Batch digest generator.

| **ElastiCache (Redis)** | High-performance caching |15. Analytics events (Kinesis Firehose stub): impression, view_start, view_complete, like, repost, follow, search_query.

| **Amazon Personalize** | ML-powered recommendations |16. Observability:

| **Rekognition** | Image/video analysis |   - Pino logger wrapper (correlationId).

| **Comprehend** | NLP & sentiment analysis |   - Metrics abstraction (custom dimensions).

| **Transcribe** | Speech-to-text |   - Tracing decorators for use-cases & repository calls.

| **SQS** | Message queues |17. Error model:

| **SNS** | Pub/sub messaging |   - DomainError, ValidationError, AuthError, RateLimitError, NotFoundError, ConflictError.

| **EventBridge** | Event bus |   - Unified API error translator (GraphQL + REST).

| **Kinesis** | Real-time data streaming |18. Validation schemas (Zod) for all inbound DTOs.

| **CloudWatch** | Logging & metrics |19. Migration/seed scripts (users, posts, videos, hashtags).

| **X-Ray** | Distributed tracing |20. Background jobs (SQS handlers):

| **CloudFront** | CDN |   - timeline-fanout

| **WAF** | Web application firewall |   - search-index

| **Secrets Manager** | Secrets management |   - recommendation-refresh

   - notification-dispatch

### Development Tools   - moderation-review

21. EventBridge detail-types & payload contracts (versioned).

- **ESLint + Prettier** - Code quality & formatting22. Testing:

- **Husky** - Git hooks   - Unit: 95%+ critical logic (entities, services, ranking).

- **Jest** - Testing framework (272 tests, 85%+ coverage)   - Integration: auth flow, posting, feed assembly, video pipeline (mock MediaConvert), recommendation fallback.

- **Playwright** - E2E testing   - Contract tests: GraphQL & REST schemas.

- **k6** - Performance testing   - Property-based tests: feed pagination invariants (no dupes, stable ordering).

- **LocalStack** - Local AWS emulation   - Fuzz tests: validator robustness (malformed inputs).

- **Docker** - Containerization   - Load test stubs (k6) for feed latency & publish throughput.

   - Security tests: rate limiting, replay attack attempt, JWT tamper.

---23. Performance targets (document as constants + metrics):

   - P95 feed assembly < 180ms (warm).

## 📁 Project Structure   - P99 write path (create post) < 220ms.

   - Video publish pipeline median < 3m (4K).

```text24. Edge cases list (implement handling):

social-flow-node-backend/   - Deleted author content lingering in feeds.

├── amplify/                      # Amplify configuration   - Race: simultaneous reactions same user/post.

│   ├── backend/   - Partial transcoding failure (auto retry up to N).

│   │   ├── api/                  # GraphQL API (AppSync)   - Orphaned uploads (cleanup TTL).

│   │   │   └── socialflow/   - Hashtag normalization (case + Unicode).

│   │   │       ├── schema.graphql   - Replay protection (nonce / jti in refresh token).

│   │   │       └── resolvers/    # Custom VTL/JS resolvers   - Cold cache stampede (single-flight lock).

│   │   ├── auth/                 # Cognito configuration   - Feed backfill when follow added mid-window.

│   │   ├── storage/              # S3 buckets   - Personalize outage fallback path metric flag.

│   │   └── function/             # Amplify Lambda functions25. Code style: strict TS, no implicit any, eslint config (import/order, sonar best practices), absolute imports via tsconfig paths.

│   └── team-provider-info.json   # Environment config26. Provide incremental commits suggestions (logical grouping).

│27. Provide any missing package.json scripts (build, lint, type-check, test:unit, test:integration, test:watch, seed, localstack:start, coverage, cdk:deploy).

├── infrastructure/               # CDK infrastructure28. Provide SECURITY.md and high-level threat model summary.

│   ├── bin/29. Provide README deltas for newly added advanced functionality.

│   │   └── app.ts                # CDK app entry

│   ├── stacks/INSTRUCTIONS FOR GENERATION:

│   │   ├── media-stack.ts        # MediaConvert + video pipeline- Use functional core / imperative shell.

│   │   ├── search-stack.ts       # OpenSearch domain- Keep business logic pure & testable.

│   │   └── ...                   # Other CDK stacks- Avoid over-coupling AWS SDK calls inside domain layer (use adapters).

│   └── cdk.json- Prefer async/await; no unhandled promises.

│- Return idempotent handlers (safe retries).

├── src/- Provide code in TypeScript with explicit types.

│   ├── config/                   # Configuration management- Keep files small & cohesive.

│   │   └── index.ts              # Environment config with Zod validation- Add TODO comments only where external service config is required.

│   │- For large sections output in batches if necessary.

│   ├── domain/                   # Domain layer (business logic)

│   │   ├── entities/             # Domain entitiesSTART NOW by:

│   │   │   └── index.ts          # User, Post, Comment, etc.1. Listing gaps vs current README.

│   │   ├── repositories/         # Repository interfaces (ports)2. Proposing a prioritized implementation roadmap (milestones).

│   │   │   └── index.ts3. Scaffolding missing critical interfaces & base entities.

│   │   └── services/             # Domain servicesThen proceed through the list systematically.

│   │       └── index.ts

│   │

│   ├── application/              # Application layer (use cases)### Platform Vision

│   │   ├── use-cases/

│   │   │   ├── create-post.tsA social media platform combining:

│   │   │   ├── follow-user.ts- **Short & long-form videos** (YouTube-style)

│   │   │   └── upload-video.ts- **Real-time social feeds** (Twitter-style)

│   │   ├── services/             # Application services- **Live streaming** (Twitch-style)

│   │   │   ├── post-service.ts- **AI-powered recommendations**

│   │   │   ├── user-service.ts- **Advanced moderation**

│   │   │   └── video-service.ts- **Real-time notifications**

│   │   └── container.ts          # Dependency injection

│   │### Key Differentiators

│   ├── infrastructure/           # Infrastructure layer (adapters)

│   │   ├── persistence/✅ **Clean Architecture**: Domain-driven design with clear layer separation  

│   │   │   └── dynamodb-repository.ts✅ **Type Safety**: Strict TypeScript with comprehensive type coverage  

│   │   ├── storage/✅ **AWS Native**: Leverages AWS managed services for scalability  

│   │   │   └── s3-storage.ts✅ **Observability**: Built-in logging, metrics, and distributed tracing  

│   │   ├── cache/✅ **Multi-Environment**: Dev, staging, production environments  

│   │   │   └── redis-cache.ts✅ **Event-Driven**: Async workflows with SQS, SNS, EventBridge  

│   │   ├── search/✅ **Serverless-First**: Lambda functions with auto-scaling  

│   │   │   └── opensearch-client.ts

│   │   ├── media/---

│   │   │   ├── mediaconvert-service.ts

│   │   │   └── ivs-service.ts## 🏗️ Architecture

│   │   └── ml/

│   │       ├── personalize-service.ts### Layered Architecture

│   │       ├── rekognition-service.ts

│   │       └── comprehend-service.ts```

│   │┌─────────────────────────────────────────────────┐

│   ├── interfaces/               # Interface layer (API)│         Interfaces (API/GraphQL/Events)         │

│   │   ├── graphql/              # GraphQL resolvers│  GraphQL (AppSync) | REST (API Gateway+Lambda)  │

│   │   │   ├── resolvers/│       DynamoDB Streams | S3 Events              │

│   │   │   └── custom-resolvers/└─────────────────────┬───────────────────────────┘

│   │   ├── rest/                 # REST API handlers                      │

│   │   │   ├── handlers/┌─────────────────────▼───────────────────────────┐

│   │   │   ├── middleware/│         Application (Use Cases/Services)        │

│   │   │   └── server.ts│   Post Service | User Service | Video Service   │

│   │   └── events/               # Event processors│  Timeline Fanout | Search Index | Moderation    │

│   │       ├── video-ingest-handler.ts└─────────────────────┬───────────────────────────┘

│   │       ├── timeline-fanout-handler.ts                      │

│   │       └── notification-dispatcher-handler.ts┌─────────────────────▼───────────────────────────┐

│   ││          Domain (Entities/Services)             │

│   ├── observability/            # Observability layer│  User | Post | Comment | VideoJob | LiveStream  │

│   │   ├── logger.ts             # Structured logging (pino)│    Value Objects | Domain Services | Rules      │

│   │   ├── metrics.ts            # CloudWatch metrics (EMF)└─────────────────────┬───────────────────────────┘

│   │   └── tracing.ts            # X-Ray tracing                      │

│   │┌─────────────────────▼───────────────────────────┐

│   └── utils/                    # Shared utilities│        Infrastructure (Adapters/Ports)          │

│       ├── errors.ts│  DynamoDB | S3 | Redis | SQS | SNS | OpenSearch │

│       ├── validators.ts│  MediaConvert | IVS | Personalize | Rekognition │

│       └── helpers.ts└─────────────────────────────────────────────────┘

│```

├── test/                         # Tests

│   ├── unit/### Single-Table DynamoDB Design

│   ├── integration/

│   ├── e2e/```

│   ├── performance/PK                    SK                          EntityType    GSI1PK    GSI1SK        GSI3PK           GSI3SK

│   └── setup.ts─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

│USER#<userId>         PROFILE                     USER          -         -             -                -

├── docs/                         # DocumentationUSER#<userId>         FOLLOWING#<targetId>        FOLLOW        -         -             -                -

│   ├── ARCHITECTURE_DIAGRAMS.md  # Visual representationsUSER#<userId>         FOLLOWER#<sourceId>         FOLLOW        -         -             -                -

│   ├── API_ENDPOINTS.md          # Complete API referencePOST#<postId>         METADATA                    POST          POST      <createdAt>   USER#<authorId>  <createdAt>

│   ├── TESTING_COMMANDS.md       # Testing guidePOST#<postId>         COMMENT#<commentId>         COMMENT       -         -             -                -

│   ├── DEPLOYMENT_COMMANDS.md    # Deployment proceduresPOST#<postId>         REACTION#<userId>           REACTION      -         -             -                -

│   ├── PROJECT_SUMMARY.md        # Quick referenceTIMELINE#<userId>     POSTREF#<postId>#<ts>       TIMELINE      -         -             -                -

│   ├── GRAPHQL_API.mdHASHTAG#<tag>         POSTREF#<postId>#<ts>       HASHTAG       HASHTAG#  <createdAt>   -                -

│   ├── SECURITY.md```

│   └── ...

│### Event-Driven Workflows

├── scripts/                      # Utility scripts

│   ├── seed-data.ts```mermaid

│   └── deploy.tsgraph LR

│    A[User Upload] --> B[S3 Event]

├── .env.example                  # Environment variables template    B --> C[EventBridge]

├── package.json    C --> D[Video Ingest λ]

├── tsconfig.json    D --> E[MediaConvert]

├── jest.config.ts    E --> F[Completion Event]

├── docker-compose.yml            # LocalStack + DynamoDB local    F --> G[Transcode Complete λ]

└── README.md    G --> H[Update DynamoDB]

```    G --> I[Invalidate CloudFront]

    G --> J[Send Notification]

---```



## 📋 Prerequisites---



Before you begin, ensure you have the following installed:## ✨ Features



- **Node.js** >= 20.0.0 ([Download](https://nodejs.org/))### Core Features

- **pnpm** >= 8.0.0 (`npm install -g pnpm`)

- **AWS CLI** >= 2.0 ([Install Guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html))- ✅ **GraphQL API** (AppSync) - Real-time subscriptions, optimistic UI

- **AWS Amplify CLI** >= 12.0 (`npm install -g @aws-amplify/cli`)- ✅ **REST API** (API Gateway + Lambda) - Media workflows, admin operations

- **AWS CDK CLI** >= 2.120 (`npm install -g aws-cdk`)- ✅ **User Authentication** (Cognito) - JWT, MFA, social login

- **Docker** (for LocalStack) ([Download](https://www.docker.com/))- ✅ **Post Management** - Text, images, videos, hashtags, mentions

- **Git**- ✅ **Social Graph** - Follow/unfollow, timelines, reactions

- ✅ **Comments** - Nested threading, reactions

### AWS Account Setup- ✅ **Search** (OpenSearch) - Full-text search, autocomplete, hashtags

- ✅ **Notifications** - Real-time, 21+ notification types

1. Create an AWS account if you don't have one- ✅ **Analytics** - User engagement, post metrics, trending

2. Configure AWS CLI with credentials:

### Video Platform

   ```powershell

   aws configure- ✅ **Video Upload** - Presigned URLs, resumable uploads

   ```- ✅ **Transcoding** (MediaConvert) - Multi-quality (240p-4K), HLS/DASH

- ✅ **Adaptive Streaming** - Quality selection, bandwidth optimization

3. Set up Amplify CLI:- ✅ **Thumbnails** - Auto-generation, multiple frames

- ✅ **Live Streaming** (Amazon IVS) - Low-latency (<3s), recording

   ```powershell

   amplify configure### AI/ML Features

   ```

- ✅ **Content Moderation** (Rekognition + Comprehend) - NSFW, toxicity, violence

---- ✅ **Video Analysis** (Rekognition) - Labels, faces, objects

- ✅ **Recommendations** (Personalize) - Personalized feeds, collaborative filtering

## 🚀 Getting Started- ✅ **Sentiment Analysis** (Comprehend) - Comment sentiment, emotion detection

- ✅ **Transcription** (Transcribe) - Auto-captions, subtitles

### 1. Clone the Repository

### Infrastructure

```powershell

cd c:\Users\nirma\Downloads\- ✅ **Multi-Environment** - Dev, staging, production

cd social-flow-node-backend- ✅ **Auto-Scaling** - Lambda, DynamoDB, ElastiCache

```- ✅ **Caching** (Redis) - Timeline, recommendations, rate limiting

- ✅ **CDN** (CloudFront) - Global content delivery

### 2. Install Dependencies- ✅ **Queue Processing** (SQS) - Timeline fanout, media processing

- ✅ **Pub/Sub** (SNS) - Event broadcasting, notifications

```powershell- ✅ **Monitoring** (CloudWatch + X-Ray) - Logs, metrics, traces

pnpm install- ✅ **Security** (WAF) - Rate limiting, bot protection

```

---

### 3. Configure Environment

## 🛠️ Tech Stack

```powershell

cp .env.example .env### Core Technologies

# Edit .env with your configuration

```| Technology | Version | Purpose |

|------------|---------|---------|

### 4. Initialize Amplify| **Node.js** | 20+ | Runtime environment |

| **TypeScript** | 5.3+ | Type-safe development |

```powershell| **pnpm** | 8+ | Fast package manager |

# Initialize Amplify backend| **AWS Amplify CLI** | 12+ | Backend infrastructure |

amplify init| **AWS CDK** | 2.120+ | Custom infrastructure |



# Follow the prompts:### AWS Services

# - Environment name: dev

# - Default editor: VS Code| Service | Purpose |

# - AWS Profile: default (or your profile name)|---------|---------|

```| **Cognito** | Authentication & authorization |

| **AppSync** | GraphQL API with real-time subscriptions |

### 5. Add Amplify Categories| **API Gateway** | REST API endpoints |

| **Lambda** | Serverless compute |

```powershell| **DynamoDB** | NoSQL database (single-table design) |

# Add authentication (Cognito)| **S3** | Object storage for media |

amplify add auth| **MediaConvert** | Video transcoding |

| **Amazon IVS** | Live streaming |

# Add GraphQL API (AppSync)| **OpenSearch** | Full-text search |

amplify add api| **ElastiCache (Redis)** | High-performance caching |

| **Amazon Personalize** | ML-powered recommendations |

# Add storage (S3 buckets)| **Rekognition** | Image/video analysis |

amplify add storage| **Comprehend** | NLP & sentiment analysis |

| **Transcribe** | Speech-to-text |

# Push to create cloud resources| **SQS** | Message queues |

amplify push| **SNS** | Pub/sub messaging |

```| **EventBridge** | Event bus |

| **Kinesis** | Real-time data streaming |

### 6. Bootstrap CDK (First Time Only)| **CloudWatch** | Logging & metrics |

| **X-Ray** | Distributed tracing |

```powershell| **CloudFront** | CDN |

cdk bootstrap aws://ACCOUNT-ID/REGION| **WAF** | Web application firewall |

```| **Secrets Manager** | Secrets management |



### 7. Deploy CDK Stacks### Development Tools



```powershell- **ESLint + Prettier** - Code quality & formatting

# Deploy all custom infrastructure- **Husky** - Git hooks

pnpm cdk:deploy- **Jest** - Testing framework

```- **LocalStack** - Local AWS emulation

- **Docker** - Containerization

### 8. Generate GraphQL Types

---

```powershell

pnpm generate:graphql## 📁 Project Structure

```

```

---social-flow-node-backend/

├── amplify/                      # Amplify configuration

## ⚙️ Environment Setup│   ├── backend/

│   │   ├── api/                  # GraphQL API (AppSync)

### Environment Variables│   │   │   └── socialflow/

│   │   │       ├── schema.graphql

Copy `.env.example` to `.env` and configure:│   │   │       └── resolvers/    # Custom VTL/JS resolvers

│   │   ├── auth/                 # Cognito configuration

```env│   │   ├── storage/              # S3 buckets

# Core│   │   └── function/             # Amplify Lambda functions

NODE_ENV=development│   └── team-provider-info.json   # Environment config

REGION=us-east-1│

LOG_LEVEL=info├── infrastructure/               # CDK infrastructure

│   ├── bin/

# Cognito (from Amplify)│   │   └── app.ts                # CDK app entry

COGNITO_USER_POOL_ID=│   ├── stacks/

COGNITO_CLIENT_ID=│   │   ├── media-stack.ts        # MediaConvert + video pipeline

COGNITO_IDENTITY_POOL_ID=│   │   ├── search-stack.ts       # OpenSearch domain

│   │   ├── personalization-stack.ts

# DynamoDB│   │   ├── monitoring-stack.ts   # Alarms & dashboards

DYNAMODB_TABLE_MAIN=SocialFlow-Main-dev│   │   └── networking-stack.ts   # VPC, subnets, security groups

│   └── cdk.json

# S3 Buckets│

S3_BUCKET_UPLOADS=socialflow-uploads-dev├── src/

S3_BUCKET_TRANSCODED=socialflow-transcoded-dev│   ├── config/                   # Configuration management

│   │   └── index.ts              # Environment config with Zod validation

# ... (see .env.example for full list)│   │

```│   ├── domain/                   # Domain layer (business logic)

│   │   ├── entities/             # Domain entities

### Multi-Environment Setup│   │   │   └── index.ts          # User, Post, Comment, etc.

│   │   ├── repositories/         # Repository interfaces (ports)

```powershell│   │   │   └── index.ts

# Create staging environment│   │   └── services/             # Domain services

amplify env add staging│   │       └── index.ts          # Timeline, validation, moderation

│   │

# Create production environment│   ├── application/              # Application layer (use cases)

amplify env add prod│   │   ├── use-cases/

│   │   │   ├── create-post.ts

# Switch between environments│   │   │   ├── follow-user.ts

amplify env checkout dev│   │   │   └── upload-video.ts

amplify env checkout staging│   │   ├── services/             # Application services

amplify env checkout prod│   │   │   ├── post-service.ts

```│   │   │   ├── user-service.ts

│   │   │   └── video-service.ts

---│   │   └── container.ts          # Dependency injection

│   │

## 💻 Development│   ├── infrastructure/           # Infrastructure layer (adapters)

│   │   ├── persistence/

### Local Development│   │   │   └── dynamodb-repository.ts

│   │   ├── storage/

```powershell│   │   │   └── s3-storage.ts

# Start API server in watch mode│   │   ├── cache/

pnpm dev│   │   │   └── redis-cache.ts

│   │   ├── queues/

# Run TypeScript compiler in watch mode│   │   │   ├── sqs-queue.ts

pnpm dev:watch│   │   │   └── sns-pubsub.ts

│   │   ├── search/

# Start LocalStack for AWS emulation│   │   │   └── opensearch-client.ts

docker-compose up -d│   │   ├── media/

```│   │   │   ├── mediaconvert-service.ts

│   │   │   └── ivs-service.ts

### Code Quality│   │   ├── ml/

│   │   │   ├── personalize-service.ts

```powershell│   │   │   ├── rekognition-service.ts

# Run linter│   │   │   └── comprehend-service.ts

pnpm lint│   │   └── auth/

│   │       └── cognito-client.ts

# Fix linting issues│   │

pnpm lint:fix│   ├── interfaces/               # Interface layer (API)

│   │   ├── graphql/              # GraphQL resolvers

# Format code│   │   │   ├── resolvers/

pnpm format│   │   │   └── custom-resolvers/

│   │   ├── rest/                 # REST API handlers

# Type check│   │   │   ├── handlers/

pnpm type-check│   │   │   ├── middleware/

```│   │   │   └── server.ts

│   │   └── events/               # Event processors

### Pre-commit Hooks│   │       ├── video-ingest-handler.ts

│   │       ├── transcode-complete-handler.ts

Husky is configured to run linting and formatting before commits:│   │       ├── timeline-fanout-handler.ts

│   │       ├── search-indexer-handler.ts

```powershell│   │       └── notification-dispatcher-handler.ts

git commit -m "feat: add new feature"│   │

# Automatically runs: lint-staged│   ├── observability/            # Observability layer

```│   │   ├── logger.ts             # Structured logging (pino)

│   │   ├── metrics.ts            # CloudWatch metrics (EMF)

---│   │   └── tracing.ts            # X-Ray tracing

│   │

## 🧪 Testing│   └── utils/                    # Shared utilities

│       ├── errors.ts

### Run Tests│       ├── validators.ts

│       └── helpers.ts

```powershell│

# Run all tests├── test/                         # Tests

pnpm test│   ├── unit/

│   ├── integration/

# Run tests in watch mode│   ├── fixtures/

pnpm test:watch│   └── setup.ts

│

# Run with coverage├── scripts/                      # Utility scripts

pnpm test:coverage│   ├── seed-data.ts

│   └── deploy.ts

# Run unit tests only│

pnpm test:unit├── layers/                       # Lambda layers

│   └── shared-dependencies/

# Run integration tests│

pnpm test:integration├── .env.example                  # Environment variables template

├── package.json

# Run E2E tests├── tsconfig.json

pnpm test:e2e├── jest.config.ts

├── .eslintrc.json

# Run performance tests├── .prettierrc.json

pnpm test:performance├── docker-compose.yml            # LocalStack + DynamoDB local

```└── README.md

```

### Test Statistics

---

- ✅ **272 Tests** - All passing

- ✅ **85%+ Code Coverage**## 📋 Prerequisites

- ✅ **Unit Tests** - Domain entities, services, use cases

- ✅ **Integration Tests** - API endpoints, database operationsBefore you begin, ensure you have the following installed:

- ✅ **E2E Tests** - Complete user workflows

- ✅ **Performance Tests** - Load testing, stress testing- **Node.js** >= 20.0.0 ([Download](https://nodejs.org/))

- **pnpm** >= 8.0.0 (`npm install -g pnpm`)

---- **AWS CLI** >= 2.0 ([Install Guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html))

- **AWS Amplify CLI** >= 12.0 (`npm install -g @aws-amplify/cli`)

## 🚢 Deployment- **AWS CDK CLI** >= 2.120 (`npm install -g aws-cdk`)

- **Docker** (for LocalStack) ([Download](https://www.docker.com/))

### Deploy to Dev- **Git**



```powershell### AWS Account Setup

# Push Amplify changes

amplify push1. Create an AWS account if you don't have one

2. Configure AWS CLI with credentials:

# Deploy CDK stacks   ```bash

pnpm cdk:deploy   aws configure

   ```

# Verify deployment3. Set up Amplify CLI:

amplify status   ```bash

```   amplify configure

   ```

### Deploy to Production

---

```powershell

# Switch to production environment## 🚀 Getting Started

amplify env checkout prod

### 1. Clone the Repository

# Deploy with confirmation

amplify push --yes```bash

cd c:\Users\nirma\Downloads\

# Deploy CDK with all stacks# The backend is already created at: social-flow-node-backend

pnpm cdk:deploy --allcd social-flow-node-backend

```

# Invalidate CloudFront cache

aws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"### 2. Install Dependencies

```

```bash

### CI/CD Pipelinepnpm install

```

GitHub Actions workflow (`.github/workflows/deploy.yml`):

### 3. Configure Environment

- **Automated Testing** - Runs on every PR

- **Staging Deployment** - Auto-deploy on main branch```bash

- **Production Deployment** - Manual approval requiredcp .env.example .env

- **Rollback Support** - Automated rollback on failure# Edit .env with your configuration

```

---

### 4. Initialize Amplify

## 📚 API Documentation

```bash

### GraphQL API# Initialize Amplify backend

amplify init

Access GraphQL Playground:

# Follow the prompts:

```text# - Environment name: dev

https://YOUR_APPSYNC_API_ID.appsync-api.REGION.amazonaws.com/graphql# - Default editor: VS Code

```# - AWS Profile: default (or your profile name)

```

### REST API Endpoints

### 5. Add Amplify Categories

Base URL: `https://API_ID.execute-api.REGION.amazonaws.com/STAGE`

```bash

#### Media Endpoints# Add authentication (Cognito)

amplify add auth

```text

POST   /media/upload-url        # Get presigned upload URL# Add GraphQL API (AppSync)

POST   /media/transcode/callback # MediaConvert webhookamplify add api

GET    /media/:id/status         # Get transcode status

```# Add storage (S3 buckets)

amplify add storage

#### Live Streaming

# Push to create cloud resources

```textamplify push

POST   /live/channels            # Create IVS channel```

GET    /live/channels/:id        # Get channel details

POST   /live/channels/:id/start  # Start stream### 6. Bootstrap CDK (First Time Only)

POST   /live/channels/:id/end    # End stream

``````bash

cdk bootstrap aws://ACCOUNT-ID/REGION

#### Admin```



```text### 7. Deploy CDK Stacks

GET    /admin/health             # Health check

GET    /admin/metrics            # Platform metrics```bash

```# Deploy all custom infrastructure

pnpm cdk:deploy

For complete API documentation, see:```



- [API Endpoints Reference](./docs/API_ENDPOINTS.md)### 8. Generate GraphQL Types

- [GraphQL API Guide](./docs/GRAPHQL_API.md)

```bash

---pnpm generate:graphql

```

## 📊 Observability

---

### Logging

## ⚙️ Environment Setup

Structured JSON logs with pino:

### Environment Variables

```typescript

import { logger } from '@observability/logger.js';Copy `.env.example` to `.env` and configure:



logger.info({ userId, action }, 'User performed action');```env

logger.error({ error, context }, 'Operation failed');# Core

```NODE_ENV=development

REGION=us-east-1

### MetricsLOG_LEVEL=info



CloudWatch metrics with EMF:# Cognito (from Amplify)

COGNITO_USER_POOL_ID=

```typescriptCOGNITO_CLIENT_ID=

import { metricsService } from '@observability/metrics.js';COGNITO_IDENTITY_POOL_ID=



await metricsService.recordLatency('API.CreatePost', 150);# DynamoDB

await metricsService.recordError('Video.Transcode', 'TimeoutError');DYNAMODB_TABLE_MAIN=SocialFlow-Main-dev

```

# S3 Buckets

### TracingS3_BUCKET_UPLOADS=socialflow-uploads-dev

S3_BUCKET_TRANSCODED=socialflow-transcoded-dev

X-Ray distributed tracing:

# ... (see .env.example for full list)

```typescript```

import { trace } from '@observability/tracing.js';

### Multi-Environment Setup

@trace('ProcessVideo')

async processVideo(videoId: string) {```bash

  // Function automatically traced# Create staging environment

}amplify env add staging

```

# Create production environment

### Dashboardsamplify env add prod



CloudWatch dashboards are automatically created for:# Switch between environments

amplify env checkout dev

- API latency & error ratesamplify env checkout staging

- DynamoDB throttles & capacityamplify env checkout prod

- Lambda invocations & duration```

- MediaConvert job success rate

- OpenSearch query performance---



---## 💻 Development



## 📖 Documentation### Local Development



Comprehensive documentation is available in the `docs/` directory:```bash

# Start API server in watch mode

### Core Documentationpnpm dev:api



- [**Architecture Diagrams**](./docs/ARCHITECTURE_DIAGRAMS.md) - Visual representations of system architecture# Run TypeScript compiler in watch mode

- [**Project Summary**](./docs/PROJECT_SUMMARY.md) - Quick reference and executive summarypnpm dev:watch

- [**API Endpoints**](./docs/API_ENDPOINTS.md) - Complete API reference (GraphQL, REST, WebSocket)

- [**Testing Commands**](./docs/TESTING_COMMANDS.md) - Comprehensive testing guide# Start LocalStack for AWS emulation

- [**Deployment Commands**](./docs/DEPLOYMENT_COMMANDS.md) - Deployment procedures for all environmentspnpm localstack:start

```

### Additional Documentation

### Code Quality

- [GraphQL API Guide](./docs/GRAPHQL_API.md)

- [Data Model](./docs/DATA_MODEL.md)```bash

- [Security Architecture](./docs/SECURITY.md)# Run linter

- [Feed Generation](./docs/FEED_GENERATION.md)pnpm lint

- [Video Pipeline](./docs/VIDEO_PIPELINE.md)

- [Live Streaming](./docs/LIVESTREAMING.md)# Fix linting issues

- [Notifications](./docs/NOTIFICATIONS.md)pnpm lint:fix

- [Search & Discovery](./docs/SEARCH_DISCOVERY.md)

- [Analytics & Insights](./docs/ANALYTICS_INSIGHTS.md)# Format code

- [Billing & Subscriptions](./docs/BILLING_SUBSCRIPTIONS.md)pnpm format



---# Type check

pnpm type-check

## 🤝 Contributing```



Contributions are welcome! Please read our [Contributing Guide](./docs/CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.### Pre-commit Hooks



---Husky is configured to run linting and formatting before commits:



## 📄 License```bash

git commit -m "feat: add new feature"

MIT License - see [LICENSE](./LICENSE) file for details# Automatically runs: lint-staged

```

---

---

## 👥 Contributors

## 🧪 Testing

- **Lead Developer**: Nirmal Meena

- **Architecture**: Clean Architecture + DDD patterns### Run Tests

- **Infrastructure**: AWS Amplify + CDK

```bash

---# Run all tests

pnpm test

## 🙏 Acknowledgments

# Run tests in watch mode

Built with modern TypeScript patterns and AWS best practices to create a production-ready, scalable social media platform backend.pnpm test:watch



---# Run with coverage

pnpm test:coverage

## 📞 Support

# Run integration tests

- **Issues**: [GitHub Issues](https://github.com/nirmal-mina/social-flow-node/issues)pnpm test:integration

- **Documentation**: [docs/](./docs/)```

- **Email**: support@socialflow.com

### Test Structure

---

```typescript

**Made with ❤️ using TypeScript, Node.js, and AWS**// Example unit test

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
