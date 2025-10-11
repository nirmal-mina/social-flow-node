<div align="center">

# 🎬 Social Flow

### **Enterprise-Grade Social Media Platform Backend**

*YouTube + Twitter Hybrid Platform with Live Streaming*

[![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![AWS](https://img.shields.io/badge/AWS-Cloud%20Native-FF9900?style=for-the-badge&logo=amazon-aws&logoColor=white)](https://aws.amazon.com/)
[![Tests](https://img.shields.io/badge/Tests-272%20Passing-00C853?style=for-the-badge&logo=jest&logoColor=white)](https://jestjs.io/)
[![Coverage](https://img.shields.io/badge/Coverage-85%25+-4CAF50?style=for-the-badge&logo=codecov&logoColor=white)](https://github.com/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

[**Features**](#-core-features) • [**Architecture**](#-architecture) • [**Quick Start**](#-quick-start) • [**Documentation**](#-documentation) • [**API Reference**](#-api-reference)

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Core Features](#-core-features)
- [Architecture](#-architecture)
- [Technology Stack](#-technology-stack)
- [System Diagrams](#-system-diagrams)
- [Quick Start](#-quick-start)
- [API Reference](#-api-reference)
- [Feature Deep Dive](#-feature-deep-dive)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Project Statistics](#-project-statistics)
- [Team](#-development-team)
- [Documentation](#-documentation)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🚀 Overview

**Social Flow** is a production-ready, enterprise-grade social media platform backend that seamlessly combines the best features of YouTube, Twitter, and Twitch into a unified, scalable platform. Built with TypeScript, Node.js 20+, and AWS cloud-native services, it provides a complete infrastructure for video streaming, social networking, and live broadcasting.

### 🎯 What Makes Social Flow Unique?

- **🎥 Video Platform** - Professional video upload, transcoding (240p-4K), and adaptive streaming
- **🐦 Social Network** - Real-time feeds, posts, comments, reactions, and social graph
- **📡 Live Streaming** - Low-latency live broadcasts with real-time chat
- **🔍 Smart Discovery** - AI-powered recommendations and full-text search
- **💰 Monetization** - Subscription tiers, creator payouts, and ad management
- **🔒 Enterprise Security** - Multi-factor authentication, rate limiting, and content moderation
- **📊 Advanced Analytics** - Real-time insights, engagement metrics, and business intelligence

### ✅ Production Ready

```
✅ 272 Tests Passing (100% pass rate)
✅ 85%+ Code Coverage
✅ 15 Development Phases Complete
✅ 50,000+ Lines of Production Code
✅ 25+ AWS Services Integrated
✅ Zero Critical Security Issues
✅ Full CI/CD Pipeline with GitHub Actions
✅ Comprehensive Documentation (20+ guides)
```

---

## 👨‍💻 Development Team

### Lead Developer

<table>
<tr>
<td align="center">
<b>Nirmal Meena</b><br />
Backend Developer<br />
<a href="https://github.com/nirmal-mina">GitHub</a> •
<a href="https://www.linkedin.com/in/nirmal-mina-4b0b951b2">LinkedIn</a><br />
📱 +91 93516 88554<br />
🎮 <a href="https://play.google.com/store/apps/dev?id=8527374326938151756">Portfolio</a>
</td>
</tr>
</table>

### Core Contributors

<table>
<tr>
<td align="center" width="33%">
<b>Sumit Sharma</b><br />
Developer<br />
<a href="https://github.com/iamsumitxyz">GitHub</a> •
<a href="https://www.linkedin.com/in/sumit-kumar-sharma-084bb6160">LinkedIn</a><br />
📱 +91 93047 68420
</td>
<td align="center" width="33%">
<b>Koduru Suchith</b><br />
Developer<br />
<a href="https://github.com/suchith83">GitHub</a> •
<a href="https://www.linkedin.com/in/suchith-koduru-34966022b">LinkedIn</a><br />
📱 +91 93047 68420
</td>
<td align="center" width="33%">
<b>Kushal Gupta</b><br />
Developer<br />
<a href="https://github.com/nirmal-mina">GitHub</a> •
<a href="https://www.linkedin.com/in/kushal-gupta-11a80622a">LinkedIn</a><br />
📱 +91 70873 84521
</td>
</tr>
</table>
  

- **Name**: Koduru Suchith
- **GitHub**: [@suchith83](https://github.com/suchith83)
- **LinkedIn**: [Koduru Suchith](https://www.linkedin.com/in/suchith-koduru-34966022b)
- **Mobile**: +91 93047 68420

- **Name**: Kushal Gupta
- **GitHub**: [@suchith83](https://github.com/nirmal-mina)
- **LinkedIn**: [Kushal Gupta](https://www.linkedin.com/in/kushal-gupta-11a80622a)
- **Mobile**: +91 70873 84521



## Architecture

Clean Architecture layering keeps business logic independent of AWS and frameworks.

```text
┌─────────────────────────────────────┐
│ INTERFACES (API/Events/WS)         │ GraphQL (AppSync), REST (API GW), WebSocket
├─────────────────────────────────────┤
│ APPLICATION (Use Cases/Services)   │ Orchestrates workflows, DTOs, validation
├─────────────────────────────────────┤
│ DOMAIN (Entities/Value Objects)    │ Pure business rules and invariants
├─────────────────────────────────────┤
│ INFRASTRUCTURE (Adapters)          │ DynamoDB, S3, Redis, SQS/SNS, IVS, etc.
└─────────────────────────────────────┘
```

Single-table DynamoDB (excerpt):

```text
PK                   SK                          EntityType   GSI1PK            GSI1SK
────────────────────────────────────────────────────────────────────────────────────────
USER#<userId>        PROFILE                     USER        -                 -
POST#<postId>        METADATA                    POST        POST              <createdAt>
POST#<postId>        COMMENT#<commentId>         COMMENT     -                 -
POST#<postId>        REACTION#<userId>           REACTION    -                 -
TIMELINE#<userId>    POSTREF#<postId>#<ts>       TIMELINE    -                 -
HASHTAG#<tag>        POSTREF#<postId>#<ts>       HASHTAG     HASHTAG#<tag>     <createdAt>
VIDEO#<videoId>      METADATA                    VIDEO       USER#<authorId>   <createdAt>
```

Event-driven video pipeline (simplified):

```text
User Upload → S3 Event → EventBridge → Ingest λ → MediaConvert → Completion Event → Update DB/Cache → Notify
```

---

## Core Features

- Auth & Users: Cognito + JWT, OAuth providers, MFA, sessions, verification
- Social Graph: follow/unfollow, blocks, bookmarks, mentions, hashtags, trending
- Posts & Comments: rich posts, nested comments, reactions, repost/quote
- Video Platform: chunked uploads, auto-transcoding (240p–4K), subtitles, chapters
- Live Streaming: low-latency IVS, chat via WebSocket, recording/DVR
- Recommendations: Personalize integration with heuristic fallback and diversity controls
- Search & Discovery: OpenSearch indexing, hashtag feeds, autocomplete
- Notifications: in-app, push/email/SMS via SNS; 20+ event types
- Analytics: engagement signals (views, likes, watch time), Kinesis/CloudWatch metrics
- Security & Abuse Controls: rate limiting, input sanitation, content moderation (Rekognition/Comprehend)

---

## Tech Stack

- Core: Node.js 20+, TypeScript 5+, pnpm
- AWS: AppSync, API Gateway, Lambda, DynamoDB, S3, CloudFront, Cognito, ElastiCache (Redis), OpenSearch, MediaConvert, IVS, SNS, SQS, EventBridge, Personalize, Rekognition, Comprehend, Transcribe, CloudWatch, X-Ray, Secrets Manager
- Tooling: AWS CDK, Amplify CLI, Jest, Playwright, k6, ESLint, Prettier, Husky, LocalStack, Docker

---

## Project Structure (high level)

```text
src/
  domain/           # Entities, value-objects, domain services
  application/      # Use-cases and app services
  infrastructure/   # AWS/DB/cache/search/media adapters
  interfaces/       # GraphQL/REST/WebSocket + event handlers
  ai/               # AI/ML integrations
  observability/    # logger, metrics, tracing
  security/         # auth helpers, guards, rate-limits
  utils/            # errors, validators, helpers
infrastructure/     # CDK stacks
amplify/            # Amplify (AppSync, Auth, S3, etc.)
docs/               # Detailed documentation
test/               # unit, integration, e2e, performance
scripts/            # seed/deploy utilities
```

See also: `docs/PROJECT_SUMMARY.md`, `docs/ARCHITECTURE_DIAGRAMS.md`.

---

## Prerequisites

- Node.js >= 20
- pnpm >= 8
- AWS CLI v2 (configured credentials/profile)
- Amplify CLI >= 12
- AWS CDK >= 2.120
- Docker (for LocalStack/OpenSearch/Redis during tests)

Verify locally (PowerShell):

```powershell
node --version
pnpm --version
aws --version
amplify --version
cdk --version
docker --version
```

---

## Quick Start

```powershell
# 1) Install dependencies
pnpm install

# 2) Copy and edit environment variables
cp .env.example .env

# 3) Start local services (as needed: LocalStack/DynamoDB/Redis/OpenSearch)
docker-compose up -d

# 4) Run dev API (REST) and TypeScript watch (separate terminals)
pnpm run dev:api
pnpm run dev:watch

# 5) Run tests
pnpm test
```

For GraphQL/AppSync and Amplify resources, run `amplify init` then `amplify push` when ready to provision.

---

## Environment Variables

Create `.env` from `.env.example` and set at minimum:

```text
NODE_ENV=development
AWS_REGION=us-east-1
DYNAMODB_TABLE_NAME=SocialFlow-Main-dev
S3_BUCKET_UPLOADS=socialflow-uploads-dev
S3_BUCKET_TRANSCODED=socialflow-transcoded-dev
REDIS_HOST=localhost
REDIS_PORT=6379
OPENSEARCH_ENDPOINT=http://localhost:9200
JWT_SECRET=change-me
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=30d
```

More variables for MediaConvert, IVS, CloudFront, SQS/SNS, etc. are documented in `.env.example`.

---

## NPM Scripts

- Development
  - `pnpm run dev:api` — Start REST dev server (`src/interfaces/rest/server.ts`)
  - `pnpm run dev:watch` — TypeScript watch mode
  - `pnpm run build` — Compile TypeScript and rewrite paths with tsc-alias
  - `pnpm start` — Run built server from `dist/`

- Testing
  - `pnpm test` — Run tests (Jest ESM config)
  - `pnpm test:unit` / `pnpm test:integration` — Layered test projects
  - `pnpm test:e2e` — Playwright tests
  - `pnpm test:watch` — Watch mode
  - `pnpm test:coverage` — Coverage report (HTML in `coverage/`)
  - `pnpm docker:test:up` / `pnpm docker:test:down` — Bring up/down test infra

- Linting & Formatting
  - `pnpm lint` / `pnpm lint:fix`
  - `pnpm format` / `pnpm format:check`
  - `pnpm type-check`

- Codegen & Infra
  - `pnpm generate:graphql` — Amplify/AppSync codegen
  - `pnpm cdk:synth` `pnpm cdk:diff` `pnpm cdk:deploy` — CDK workflows
  - `pnpm amplify:init` `pnpm amplify:push` — Amplify provisioning

- Utilities
  - `pnpm seed` — Seed data via `scripts/seed-data.ts`
  - `pnpm localstack:start` / `pnpm localstack:stop`

---

## Testing

The repository includes unit, integration, e2e (Playwright), and performance (k6) tests.

```powershell
# Unit tests
pnpm test:unit

# Integration tests (ensure docker-compose.test.yml services are up)
pnpm docker:test:up
pnpm test:integration

# E2E tests
pnpm test:e2e

# Coverage
pnpm test:coverage
```

More details: `docs/TESTING_COMMANDS.md`.

---

## Deployment

Two provisioning approaches are used:

1. Amplify (AppSync, Auth, S3, etc.)

  ```powershell
  amplify init
  amplify push
  amplify status
  ```

1. AWS CDK (custom stacks e.g., MediaConvert, OpenSearch, monitoring)

  ```powershell
  pnpm cdk:bootstrap
  pnpm cdk:deploy
  ```

See `docs/DEPLOYMENT.md` and `docs/DEPLOYMENT_COMMANDS.md` for environment-specific steps.

---

## API Documentation

- GraphQL operations, REST endpoints, and WebSocket contracts:
  - `docs/API_ENDPOINTS.md`
  - `docs/GRAPHQL_API.md` (and `docs/graphql-api.md`)
  - `docs/openapi.yaml` (if applicable)

---

## Observability & Security

- Observability: `src/observability/*` (pino logger, EMF metrics, X-Ray tracing)
- Security: JWT, rate limiting, input validation; content moderation via Rekognition/Comprehend
- See `docs/SECURITY.md` for the threat model and hardening guidance

---

## Contributing

Contributions are welcome. Please read `docs/CONTRIBUTING.md` for development workflow, code style, and testing guidance.

---

## License

This repository does not include a license file. If you plan to use or distribute this project, add a suitable LICENSE and update this section.

---

## Support

If you run into issues:

- Check the docs in the `docs/` folder
- Verify environment variables are set (`.env`)
- Ensure local services are running (`docker-compose up -d`)
- Run `pnpm type-check && pnpm lint` to catch issues early
- Open an issue with logs, steps, and environment details



- ✅ **Serverless-First**: Auto-scaling Lambda functions

- ✅ **Observable**: Built-in logging, metrics, and distributed tracing- [Deployment](#deployment)- [Getting Started](#-getting-started)

- ✅ **Tested**: 272 tests with 85%+ code coverage

- ✅ **Secure**: Bank-level security with OAuth 2.0, 2FA, JWT encryption- [API Documentation](#api-documentation)- [Environment Setup](#-environment-setup)



---- [Observability](#observability)- [Development](#-development)



## 🏗️ Architecture- [Documentation](#documentation)- [Testing](#-testing)



### Layered Clean Architecture- [License](#license)- [Deployment](#-deployment)



```text- [API Documentation](#-api-documentation)

┌─────────────────────────────────────────────────────────┐

│              INTERFACES LAYER                           │---- [AWS Services](#-aws-services)

│  GraphQL (AppSync) | REST (API Gateway) | Events (S3)   │

└───────────────────────┬─────────────────────────────────┘- [Observability](#-observability)

                        │

┌───────────────────────▼─────────────────────────────────┐## 🎯 Overview

│              APPLICATION LAYER                          │

│   Use Cases | Services | DTOs | Validators              │---

└───────────────────────┬─────────────────────────────────┘

                        │This is a **production-grade, enterprise-ready backend** built with **TypeScript, Node.js 20+, AWS Amplify CLI, and CDK**. It implements clean architecture principles with a hexagonal design, ensuring maintainability, testability, and scalability.

┌───────────────────────▼─────────────────────────────────┐

│              DOMAIN LAYER                               │## 🎯 Overview

│   Entities | Value Objects | Domain Services | Rules    │

└───────────────────────┬─────────────────────────────────┘### What Makes It Special?

                        │

┌───────────────────────▼─────────────────────────────────┐This is a **production-grade, enterprise-ready backend** built with **TypeScript, Node.js 20+, AWS Amplify CLI, and CDK**. It implements clean architecture principles with a hexagonal design, ensuring maintainability, testability, and scalability.

│              INFRASTRUCTURE LAYER                       │

│   DynamoDB | S3 | Redis | SQS | ML Services | Auth      │- 🎥 **Advanced Video Platform**: Multi-quality streaming, live broadcasting, adaptive bitrate

└─────────────────────────────────────────────────────────┘

```- 🤖 **23 AI/ML Models**: Content moderation, video analysis, recommendations, sentiment analysis, trend prediction### **What Makes It Special?**



### Data Flow Architecture- 🧠 **8 Recommendation Algorithms**: Collaborative, content-based, transformers, neural CF, graph-based, smart bandit



```text- 💰 **Complete Monetization**: Subscriptions, ads, creator payouts, donations- 🎥 **Advanced Video Platform**: Multi-quality streaming, live broadcasting, adaptive bitrate

┌──────────┐     ┌──────────┐     ┌─────────┐     ┌──────────┐

│  Client  │────▶│ CloudFront│────▶│AppSync/ │────▶│  Lambda  │- 🔄 **Real-Time Features**: WebSocket support, live streaming, instant notifications- 🤖 **23 AI/ML Models**: Content moderation, video analysis, recommendations, sentiment analysis, trend prediction

│  (Web/   │     │   (CDN)   │     │API GTW  │     │Functions │

│  Mobile) │     └──────────┘     └─────────┘     └─────┬────┘- 🏗️ **Clean Architecture**: DDD, CQRS patterns, domain-driven design- 🧠 **8 Recommendation Algorithms**: Collaborative, content-based, transformers, neural CF, graph-based, smart bandit

└──────────┘                                             │

                                                         │- 📊 **Enterprise-Grade**: Comprehensive analytics, monitoring, observability- 💰 **Complete Monetization**: Subscriptions, ads, creator payouts, donations

              ┌──────────────────────────────────────────┤

              │                                          │- 🔒 **Bank-Level Security**: OAuth 2.0, 2FA, JWT, encryption at rest/transit- 🔄 **Real-Time Features**: WebSocket support, live streaming, instant notifications

              ▼                                          ▼

     ┌─────────────────┐                      ┌──────────────────┐- 🏗️ **Clean Architecture**: DDD, CQRS patterns, domain-driven design

     │   DynamoDB      │                      │  EventBridge     │

     │ (Single-Table)  │                      │  (Event Bus)     │### Platform Vision- 📊 **Enterprise-Grade**: Comprehensive analytics, monitoring, observability

     └─────────────────┘                      └────────┬─────────┘

              │                                        │- 🔒 **Bank-Level Security**: OAuth 2.0, 2FA, JWT, encryption at rest/transit

              │                                        ▼

              │                              ┌─────────────────────┐A social media platform combining:

              │                              │  SQS Queues         │

              │                              │  • Timeline Fanout  │---

              ▼                              │  • Search Index     │

     ┌─────────────────┐                     │  • Notifications    │- **Short & long-form videos** (YouTube-style)

     │  ElastiCache    │                     └─────────────────────┘

     │   (Redis)       │- **Real-time social feeds** (Twitter-style)## ✨ **Key Features**

     └─────────────────┘                      ┌─────────────────────┐

              │                               │  Media Services     │- **Live streaming** (Twitch-style)

              │                               │  • MediaConvert     │

              ▼                               │  • Amazon IVS       │- **AI-powered recommendations**### 🎯 **Core Platform**

     ┌─────────────────┐                     │  • Rekognition      │

     │  OpenSearch     │                     └─────────────────────┘- **Advanced moderation**

     │  (Full-Text)    │

     └─────────────────┘- **Real-time notifications**#### **👤 User Management & Authentication**

```

- JWT-based authentication with refresh tokens

### Single-Table DynamoDB Design

### Key Differentiators- OAuth2 social login (Google, Facebook, Twitter, GitHub)

Our DynamoDB schema uses a single-table design for optimal performance:

- Two-factor authentication (TOTP/SMS)

```text

PK                    SK                          EntityType    GSI1PK           GSI1SK- ✅ **Clean Architecture**: Domain-driven design with clear layer separation- Email & phone verification

──────────────────────────────────────────────────────────────────────────────────────

USER#<userId>         PROFILE                     USER          -                -- ✅ **Type Safety**: Strict TypeScript with comprehensive type coverage- Multi-device session management

USER#<userId>         FOLLOWING#<targetId>        FOLLOW        -                -

USER#<userId>         FOLLOWER#<sourceId>         FOLLOW        -                -- ✅ **AWS Native**: Leverages AWS managed services for scalability- Password breach detection

POST#<postId>         METADATA                    POST          POST             <createdAt>

POST#<postId>         COMMENT#<commentId>         COMMENT       -                -- ✅ **Observability**: Built-in logging, metrics, and distributed tracing- Account recovery & verification badges

POST#<postId>         REACTION#<userId>           REACTION      -                -

TIMELINE#<userId>     POSTREF#<postId>#<ts>       TIMELINE      -                -- ✅ **Multi-Environment**: Dev, staging, production environments

HASHTAG#<tag>         POSTREF#<postId>#<ts>       HASHTAG       HASHTAG#<tag>    <createdAt>

VIDEO#<videoId>       METADATA                    VIDEO         USER#<authorId>  <createdAt>- ✅ **Event-Driven**: Async workflows with SQS, SNS, EventBridge#### **🎥 Video Platform**

LIVESTREAM#<id>       METADATA                    LIVESTREAM    -                -

```- ✅ **Serverless-First**: Lambda functions with auto-scaling



**Access Patterns Supported:**- **Upload & Processing**



- Get user profile---  - Chunked upload with resumable transfers

- Get user's followers/following

- Get post with comments and reactions  - Multi-format support (MP4, MOV, AVI, WebM)

- Get user's timeline (home feed)

- Get posts by hashtag## 🏗️ Architecture  - Automatic transcoding (240p - 4K)

- Get trending posts

- Get user's videos  - Thumbnail generation

- Get active livestreams

### Layered Architecture  - Background processing queue

---



## ✨ Features

```text- **Streaming & Playback**

### 🎯 Core Platform

┌─────────────────────────────────────────────────┐  - Adaptive bitrate streaming (HLS/DASH)

#### User Management & Authentication

│         Interfaces (API/GraphQL/Events)         │  - Multiple quality options

- **Authentication**: JWT-based with refresh tokens (15min access, 30d refresh)

- **OAuth2**: Google, Facebook, Twitter, GitHub social login│  GraphQL (AppSync) | REST (API Gateway+Lambda)  │  - CDN integration (CloudFront)

- **Multi-Factor**: TOTP/SMS two-factor authentication

- **Verification**: Email & phone verification, verification badges│       DynamoDB Streams | S3 Events              │  - Subtitle & caption support

- **Session Management**: Multi-device sessions with device metadata

- **Security**: Password breach detection, account recovery, session revocation└─────────────────────┬───────────────────────────┘  - Video chapters & timestamps



#### Social Networking                      │  - Offline download (premium)



- **Posts**: Rich text, images, videos, hashtags, mentions, reactions┌─────────────────────▼───────────────────────────┐

- **Comments**: Nested threading with infinite depth, reactions on comments

- **Reactions**: Multiple reaction types (like, love, laugh, wow, sad, angry)│         Application (Use Cases/Services)        │- **Live Streaming**

- **Reposting**: Quote posts and simple reposts

- **Hashtags**: Trending topics, hashtag following│   Post Service | User Service | Video Service   │  - Real-time video streaming (AWS IVS)

- **Mentions**: User mentions with notifications

- **Bookmarks**: Save posts for later│  Timeline Fanout | Search Index | Moderation    │  - Live chat via WebSocket

- **Follow System**: Follow/unfollow with follower/following counts

- **Blocking**: User blocking and muting└─────────────────────┬───────────────────────────┘  - Interactive features (polls, Q&A, donations)



### 🎥 Video Platform                      │  - Stream recording & DVR



#### Upload & Processing┌─────────────────────▼───────────────────────────┐  - Multi-camera support



- **Chunked Upload**: Resumable uploads for large files│          Domain (Entities/Services)             │

- **Multi-Format**: MP4, MOV, AVI, WebM, MKV support

- **Transcoding**: Automatic multi-quality (240p, 360p, 480p, 720p, 1080p, 4K)│  User | Post | Comment | VideoJob | LiveStream  │#### **📱 Social Networking**

- **Formats**: HLS and DASH adaptive streaming

- **Thumbnails**: Auto-generation with multiple preview frames│    Value Objects | Domain Services | Rules      │- Rich text posts with media galleries

- **Processing Queue**: Background job queue with retry logic

└─────────────────────┬───────────────────────────┘- Nested comments with threading

#### Streaming & Playback

                      │- Reactions & likes system

- **Adaptive Bitrate**: Automatic quality switching based on bandwidth

- **CDN Delivery**: CloudFront global content delivery┌─────────────────────▼───────────────────────────┐- Repost & quote functionality

- **Subtitles**: Support for VTT/SRT caption files

- **Chapters**: Video chapters with timestamps│        Infrastructure (Adapters/Ports)          │- Hashtag support & trending topics

- **Speed Control**: Playback speed adjustment (0.5x - 2x)# 🚀 Social Flow Backend – TypeScript/Node.js + AWS

- **Offline Mode**: Download for offline viewing (premium feature)│  DynamoDB | S3 | Redis | SQS | SNS | OpenSearch │- User mentions with notifications



#### Live Streaming│  MediaConvert | IVS | Personalize | Rekognition │- Content bookmarking/saving



- **Real-Time**: Low-latency streaming (<3 seconds) via Amazon IVS└─────────────────────────────────────────────────┘- Follow/unfollow system

- **Live Chat**: WebSocket-based real-time chat

- **Interactive**: Polls, Q&A, donations during stream```- User blocking & mutingYou are assisting in completing a production-grade TypeScript Node.js backend: "Social Flow" (hybrid YouTube + Twitter). Stack: Node.js 20+, TypeScript, AWS (AppSync GraphQL + API Gateway REST + Lambda + DynamoDB single-table + S3 + MediaConvert + IVS + OpenSearch + Redis (ElastiCache) + Cognito + SNS + SQS + EventBridge + Personalize + Rekognition + Comprehend + Transcribe + CloudFront + WAF + CloudWatch + X-Ray + Secrets Manager). Clean Architecture (Domain -> Application -> Infrastructure -> Interfaces). Goal: implement missing features, harden security, add comprehensive tests, optimize performance, finalize pipelines.

- **Recording**: Automatic stream recording and DVR

- **Multi-Camera**: Support for multiple camera angles

- **Stream Key**: Secure stream key management### Single-Table DynamoDB DesignDELIVERABLES (generate or complete):



### 🤖 AI/ML Features1. Source files for any missing modules adhering to structure from README.



#### Content Moderation

PK                    SK                          EntityType    GSI1PK    GSI1SK        GSI3PK           GSI3SK3. Repositories (interfaces + DynamoDB adapters) using single-table pattern (PK/SK design provided).

- **Image Analysis**: NSFW detection, violence, graphic content (Rekognition)

- **Video Analysis**: Frame-by-frame content analysis

- **Text Moderation**: Toxicity, profanity, hate speech detection (Comprehend)

- **Sentiment Analysis**: Comment sentiment scoring9. Recommendation service:

- **Auto-Moderation**: Automatic content flagging and blocking

- **Manual Review**: Queue for human moderator review### Event-Driven Workflows   - Personalize integration fallback to heuristic blend (recency, engagement, social proximity).



#### Recommendations   - Cold-start strategies for new users & new content.



- **Collaborative Filtering**: User-user and item-item based```text   - Diversity & repetition suppression.

- **Content-Based**: Video features, hashtags, categories

- **Neural Collaborative**: Deep learning-based CFUser Upload → S3 Event → EventBridge → Video Ingest λ10. Search indexing (OpenSearch) triggers on post/video publish/update/delete + hashtag fanout.

- **Graph-Based**: Social graph proximity recommendations

- **Transformer Models**: BERT-based content understanding    → MediaConvert → Completion Event → Transcode Complete λ11. Caching:

- **Contextual Bandits**: Multi-armed bandit for exploration

- **Cold Start**: Strategies for new users and new content    → Update DynamoDB + Invalidate CloudFront + Send Notification   - Redis keys: feed:{userId}:v1, user:profile:{id}, video:meta:{id}, post:meta:{id}, rec:personal:{userId}.

- **Diversity**: Repetition suppression, category diversity

```   - Invalidation strategy & TTL table.

#### Video Analysis

12. Rate limiting & abuse controls:

- **Object Detection**: Automatic labeling and tagging

- **Face Recognition**: Celebrity detection, face tracking---   - Sliding window + token bucket (Redis LUA) for auth, posting, comments, reactions, search.

- **Scene Detection**: Scene boundaries and keyframes

- **Text Extraction**: OCR from video frames   - Adaptive penalty for abusive spikes.

- **Audio Transcription**: Speech-to-text with timestamps (Transcribe)### Core Features   - Signed JWT (access 15m, refresh 30d rotation).

- **Language Detection**: Multi-language support   - Session store with device metadata + revocation.



### 🔔 Notifications- ✅ **GraphQL API** (AppSync) - Real-time subscriptions, optimistic UI   - Input sanitation (HTML, hashtags, mentions).



**21+ Notification Types:**

- ✅ **Comments** - Nested threading, reactions   - Types: follow, mention, reply, reaction, video_published, livestream_start, recommendation_digest.

- New follower- ✅ **Notifications** - Real-time, 21+ notification types15. Analytics events (Kinesis Firehose stub): impression, view_start, view_complete, like, repost, follow, search_query.

- Post like/reaction

- Comment on post### 👤 User Management & Authentication   - Metrics abstraction (custom dimensions).

- Comment reply

- Mention in post/comment- OAuth2 social login (Google, Facebook, Twitter, GitHub)   - DomainError, ValidationError, AuthError, RateLimitError, NotFoundError, ConflictError.

- Video published- Two-factor authentication (TOTP/SMS)   - Unified API error translator (GraphQL + REST).

- Livestream started

- Donation received- Email & phone verification18. Validation schemas (Zod) for all inbound DTOs.

- Subscription expiring

- Content moderation- Multi-device session management19. Migration/seed scripts (users, posts, videos, hashtags).

- Achievement unlocked

- Password breach detection20. Background jobs (SQS handlers):

**Delivery Channels:**

- Account recovery & verification badges   - timeline-fanout

- In-app real-time (WebSocket)

- Push notifications (SNS)   - search-index

- Email digests

- SMS (urgent only)### 🎥 Video Platform   - recommendation-refresh



### 📊 Analytics   - notification-dispatch



- **User Engagement**: Views, likes, comments, shares, watch time#### Upload & Processing   - moderation-review

- **Post Performance**: Impressions, reach, engagement rate

- **Video Metrics**: Views, completion rate, retention curve21. EventBridge detail-types & payload contracts (versioned).

- **Trending**: Real-time trending calculation

- **Demographics**: Age, location, device analytics- Chunked upload with resumable transfers22. Testing:

- **A/B Testing**: Experiment framework for features



### 💰 Monetization- Automatic transcoding (240p - 4K)   - Integration: auth flow, posting, feed assembly, video pipeline (mock MediaConvert), recommendation fallback.



- **Subscriptions**: Tiered plans with Stripe integration- Thumbnail generation   - Contract tests: GraphQL & REST schemas.

- **Ads**: Pre-roll, mid-roll, display ads

- **Creator Payouts**: Revenue sharing for content creators- Background processing queue   - Property-based tests: feed pagination invariants (no dupes, stable ordering).

- **Donations**: Viewer-to-creator tipping

- **Premium Features**: Ad-free, offline, HD streaming   - Fuzz tests: validator robustness (malformed inputs).

- **Channel Memberships**: Exclusive perks for subscribers

#### Streaming & Playback   - Load test stubs (k6) for feed latency & publish throughput.

---

   - Security tests: rate limiting, replay attack attempt, JWT tamper.

## 🛠️ Technology Stack

- Adaptive bitrate streaming (HLS/DASH)23. Performance targets (document as constants + metrics):

### Core Technologies

- Multiple quality options   - P95 feed assembly < 180ms (warm).

| Technology | Version | Purpose |

|------------|---------|---------|- CDN integration (CloudFront)   - P99 write path (create post) < 220ms.

| **Node.js** | 20+ | Runtime environment |

| **TypeScript** | 5.3+ | Type-safe development |- Subtitle & caption support   - Video publish pipeline median < 3m (4K).

| **pnpm** | 8.15+ | Fast, efficient package manager |

| **AWS Amplify CLI** | 12+ | Managed backend infrastructure |- Video chapters & timestamps24. Edge cases list (implement handling):

| **AWS CDK** | 2.120+ | Custom infrastructure as code |

- Offline download (premium)   - Deleted author content lingering in feeds.

### AWS Services (25+)



| Category | Services | Purpose |#### Live Streaming   - Partial transcoding failure (auto retry up to N).

|----------|----------|---------|

| **API** | AppSync, API Gateway | GraphQL & REST APIs |

| **Compute** | Lambda | Serverless functions |

| **Database** | DynamoDB | NoSQL data store |- Multi-camera support   - Personalize outage fallback path metric flag.

| **Storage** | S3 | Object storage for media |

| **Cache** | ElastiCache (Redis) | High-speed caching |25. Code style: strict TS, no implicit any, eslint config (import/order, sonar best practices), absolute imports via tsconfig paths.

| **Search** | OpenSearch | Full-text search engine |

| **Media** | MediaConvert, IVS | Video processing & streaming |### 📱 Social Networking26. Provide incremental commits suggestions (logical grouping).

| **Auth** | Cognito | User authentication |

| **Messaging** | SQS, SNS, EventBridge | Async messaging & events |27. Provide any missing package.json scripts (build, lint, type-check, test:unit, test:integration, test:watch, seed, localstack:start, coverage, cdk:deploy).

| **AI/ML** | Personalize, Rekognition, Comprehend, Transcribe | ML services |

| **Monitoring** | CloudWatch, X-Ray | Logging, metrics, tracing |- Rich text posts with media galleries28. Provide SECURITY.md and high-level threat model summary.

| **CDN** | CloudFront | Content delivery |

| **Security** | WAF, Shield, Secrets Manager | Security & secrets |- Nested comments with threading29. Provide README deltas for newly added advanced functionality.

| **Analytics** | Kinesis Firehose | Real-time analytics |

- Reactions & likes system

### Development Tools

- Repost & quote functionalityINSTRUCTIONS FOR GENERATION:

| Tool | Purpose |

|------|---------|- Hashtag support & trending topics- Use functional core / imperative shell.

| **ESLint** | Code linting |

| **Prettier** | Code formatting |- User mentions with notifications- Keep business logic pure & testable.

| **Husky** | Git hooks |

| **Jest** | Unit & integration testing |- Content bookmarking/saving- Avoid over-coupling AWS SDK calls inside domain layer (use adapters).

| **Playwright** | End-to-end testing |

| **k6** | Performance & load testing |- Follow/unfollow system- Prefer async/await; no unhandled promises.

| **LocalStack** | Local AWS emulation |

| **Docker** | Containerization |- User blocking & muting- Return idempotent handlers (safe retries).



---- Provide code in TypeScript with explicit types.



## 📁 Project Structure### 🤖 AI/ML Features- Keep files small & cohesive.



```text- Add TODO comments only where external service config is required.

social-flow-node-backend/

│

├── amplify/                         # AWS Amplify Configuration- ✅ **Video Analysis** (Rekognition) - Labels, faces, objects

│   ├── backend/

│   │   ├── api/socialflow/          # GraphQL API (AppSync)- ✅ **Sentiment Analysis** (Comprehend) - Comment sentiment, emotion detection1. Listing gaps vs current README.

│   │   │   ├── schema.graphql       # GraphQL schema definition- ✅ **Transcription** (Transcribe) - Auto-captions, subtitles2. Proposing a prioritized implementation roadmap (milestones).

│   │   │   └── resolvers/           # Custom resolvers (VTL/JS)

│   │   ├── auth/                    # Cognito user pools3. Scaffolding missing critical interfaces & base entities.

│   │   ├── storage/                 # S3 buckets configuration

│   │   └── function/                # Amplify Lambda functions### 🔒 Security & InfrastructureThen proceed through the list systematically.You are assisting in completing a production-grade TypeScript Node.js backend: "Social Flow" (hybrid YouTube + Twitter). Stack: Node.js 20+, TypeScript, AWS (AppSync GraphQL + API Gateway REST + Lambda + DynamoDB single-table + S3 + MediaConvert + IVS + OpenSearch + Redis (ElastiCache) + Cognito + SNS + SQS + EventBridge + Personalize + Rekognition + Comprehend + Transcribe + CloudFront + WAF + CloudWatch + X-Ray + Secrets Manager). Clean Architecture (Domain -> Application -> Infrastructure -> Interfaces). Goal: implement missing features, harden security, add comprehensive tests, optimize performance, finalize pipelines.

│   └── team-provider-info.json      # Multi-environment config

│

├── infrastructure/                  # AWS CDK Infrastructure

│   ├── bin/- ✅ **Multi-Environment** - Dev, staging, productionDELIVERABLES (generate or complete):

│   │   └── app.ts                   # CDK app entry point

│   ├── stacks/- ✅ **Auto-Scaling** - Lambda, DynamoDB, ElastiCache1. Source files for any missing modules adhering to structure from README.

│   │   ├── media-stack.ts           # MediaConvert + video pipeline

│   │   ├── search-stack.ts          # OpenSearch domain- ✅ **Caching** (Redis) - Timeline, recommendations, rate limiting2. Complete domain entities: User, Session, Post, Video, Comment, Reaction, Follow, Notification, Hashtag, FeedItem, Livestream, SubscriptionPlan, BillingEvent, AbuseReport, RecommendationSnapshot.

│   │   ├── personalization-stack.ts # Personalize campaigns

│   │   ├── monitoring-stack.ts      # CloudWatch dashboards & alarms- ✅ **CDN** (CloudFront) - Global content delivery3. Repositories (interfaces + DynamoDB adapters) using single-table pattern (PK/SK design provided).

│   │   └── networking-stack.ts      # VPC, security groups

│   └── cdk.json                     # CDK configuration- ✅ **Queue Processing** (SQS) - Timeline fanout, media processing4. GraphQL schema (users, auth, posts, comments, reactions, hashtags, feeds, videos, livestream, notifications, recommendations, analytics).

│

├── src/                             # Source Code- ✅ **Pub/Sub** (SNS) - Event broadcasting, notifications5. REST endpoints (media workflow, admin, health, internal webhooks, live streaming control).

│   │

│   ├── config/                      # Configuration Management

│   │   └── index.ts                 # Environment config (Zod validated)- ✅ **Security** (WAF) - Rate limiting, bot protection7. Live streaming: IVS channel provisioning, start/stop, playback tokens, chat event handling (SQS/WebSocket).

│   │

│   ├── domain/                      # Domain Layer (Business Logic)

│   │   ├── entities/                # Domain Entities   - Video feed (ranked by watch history, freshness, CTR, diversity).

│   │   │   ├── User.ts

│   │   │   ├── Post.ts## 🛠️ Tech Stack   - Hashtag feed.

│   │   │   ├── Video.ts

│   │   │   ├── Comment.ts   - User profile feed.

│   │   │   ├── Livestream.ts

│   │   │   └── ...### Core Technologies   - Pagination: cursor-based (time+ULID) with robust backfill.

│   │   ├── value-objects/           # Value Objects

│   │   │   ├── Email.ts9. Recommendation service:

│   │   │   ├── Username.ts| Technology | Version | Purpose |   - Personalize integration fallback to heuristic blend (recency, engagement, social proximity).

│   │   │   ├── Password.ts

│   │   │   └── ...|------------|---------|---------|   - Cold-start strategies for new users & new content.

│   │   ├── repositories/            # Repository Interfaces (Ports)

│   │   │   ├── IUserRepository.ts

│   │   │   ├── IPostRepository.ts| **AWS Amplify CLI** | 12+ | Backend infrastructure |   - Redis keys: feed:{userId}:v1, user:profile:{id}, video:meta:{id}, post:meta:{id}, rec:personal:{userId}.

│   │   │   └── ...

│   │   └── services/                # Domain Services| **AWS CDK** | 2.120+ | Custom infrastructure |   - Invalidation strategy & TTL table.

│   │       ├── ContentSafetyService.ts

│   │       ├── FeedGenerationService.ts### AWS Services   - Sliding window + token bucket (Redis LUA) for auth, posting, comments, reactions, search.

│   │       └── ...

│   │| Service | Purpose |13. Security:

│   ├── application/                 # Application Layer (Use Cases)|---------|---------|   - Cognito + Google OAuth (federation) + optional TOTP MFA.

│   │   ├── use-cases/| **Cognito** | Authentication & authorization |   - Signed JWT (access 15m, refresh 30d rotation).

│   │   │   ├── auth/

│   │   │   │   ├── LoginUser.ts| **AppSync** | GraphQL API with real-time subscriptions |   - Session store with device metadata + revocation.

│   │   │   │   ├── RegisterUser.ts

│   │   │   │   └── RefreshToken.ts

│   │   │   ├── posts/| **S3** | Object storage for media |   - Content moderation pipeline (Rekognition, Comprehend toxicity, block decisions).

│   │   │   │   ├── CreatePost.ts

│   │   │   │   ├── DeletePost.ts| **Transcribe** | Speech-to-text |   - Tracing decorators for use-cases & repository calls.

│   │   │   │   └── LikePost.ts| **SQS** | Message queues |17. Error model:

│   │   │   ├── videos/

│   │   │   │   ├── UploadVideo.ts| **SNS** | Pub/sub messaging |   - DomainError, ValidationError, AuthError, RateLimitError, NotFoundError, ConflictError.

│   │   │   │   └── TranscodeVideo.ts

│   │   │   └── social/| **EventBridge** | Event bus |   - Unified API error translator (GraphQL + REST).

│   │   │       ├── FollowUser.ts| **Kinesis** | Real-time data streaming |18. Validation schemas (Zod) for all inbound DTOs.

│   │   │       └── UnfollowUser.ts

│   │   ├── services/                # Application Services| **CloudWatch** | Logging & metrics |19. Migration/seed scripts (users, posts, videos, hashtags).

│   │   │   ├── PostService.ts| **CloudFront** | CDN |   - timeline-fanout

│   │   │   ├── UserService.ts| **WAF** | Web application firewall |   - search-index

│   │   │   ├── VideoService.ts

│   │   │   └── FeedService.ts| **Secrets Manager** | Secrets management |   - recommendation-refresh

│   │   └── dtos/                    # Data Transfer Objects

│   │       └── ...   - notification-dispatch

│   │### Development Tools   - moderation-review

│   ├── infrastructure/              # Infrastructure Layer (Adapters)

│   │   ├── persistence/21. EventBridge detail-types & payload contracts (versioned).

│   │   │   ├── DynamoDBRepository.ts- **Husky** - Git hooks   - Unit: 95%+ critical logic (entities, services, ranking).

│   │   │   ├── UserRepository.ts- **Jest** - Testing framework (272 tests, 85%+ coverage)   - Integration: auth flow, posting, feed assembly, video pipeline (mock MediaConvert), recommendation fallback.

│   │   │   └── PostRepository.ts

│   │   ├── storage/- **Playwright** - E2E testing   - Contract tests: GraphQL & REST schemas.

│   │   │   └── S3StorageService.ts

│   │   ├── cache/- **k6** - Performance testing   - Property-based tests: feed pagination invariants (no dupes, stable ordering).

│   │   │   ├── RedisCacheService.ts

│   │   │   └── FeedCache.ts- **LocalStack** - Local AWS emulation   - Fuzz tests: validator robustness (malformed inputs).

│   │   ├── search/

│   │   │   └── OpenSearchClient.ts- **Docker** - Containerization   - Load test stubs (k6) for feed latency & publish throughput.

│   │   ├── messaging/

│   │   │   ├── SQSQueueService.ts   - Security tests: rate limiting, replay attack attempt, JWT tamper.

│   │   │   └── SNSPublisher.ts

│   │   ├── media/---23. Performance targets (document as constants + metrics):

│   │   │   ├── MediaConvertService.ts

│   │   │   └── IVSService.ts   - P95 feed assembly < 180ms (warm).

│   │   ├── ml/

│   │   │   ├── PersonalizeService.ts## 📁 Project Structure   - P99 write path (create post) < 220ms.

│   │   │   ├── RekognitionService.ts

│   │   │   └── ComprehendService.ts   - Video publish pipeline median < 3m (4K).

│   │   └── auth/

│   │       └── CognitoAuthService.ts```text24. Edge cases list (implement handling):

│   │

│   ├── interfaces/                  # Interface Layer (API)social-flow-node-backend/   - Deleted author content lingering in feeds.

│   │   ├── graphql/                 # GraphQL Interface

│   │   │   ├── schema.graphql       # GraphQL schema├── amplify/                      # Amplify configuration   - Race: simultaneous reactions same user/post.

│   │   │   ├── resolvers/           # Query & mutation resolvers

│   │   │   └── custom-resolvers/    # Custom Lambda resolvers│   ├── backend/   - Partial transcoding failure (auto retry up to N).

│   │   ├── rest/                    # REST API Interface

│   │   │   ├── handlers/│   │   ├── api/                  # GraphQL API (AppSync)   - Orphaned uploads (cleanup TTL).

│   │   │   │   ├── media/           # Media upload handlers

│   │   │   │   ├── livestream/      # Live streaming handlers│   │   │   └── socialflow/   - Hashtag normalization (case + Unicode).

│   │   │   │   └── admin/           # Admin handlers

│   │   │   ├── middleware/│   │   │       ├── schema.graphql   - Replay protection (nonce / jti in refresh token).

│   │   │   │   ├── auth.ts

│   │   │   │   ├── rateLimit.ts│   │   │       └── resolvers/    # Custom VTL/JS resolvers   - Cold cache stampede (single-flight lock).

│   │   │   │   └── validation.ts

│   │   │   └── server.ts            # Express server setup│   │   ├── auth/                 # Cognito configuration   - Feed backfill when follow added mid-window.

│   │   └── events/                  # Event Handlers

│   │       ├── video-ingest-handler.ts│   │   ├── storage/              # S3 buckets   - Personalize outage fallback path metric flag.

│   │       ├── transcode-complete-handler.ts

│   │       ├── timeline-fanout-handler.ts│   │   └── function/             # Amplify Lambda functions25. Code style: strict TS, no implicit any, eslint config (import/order, sonar best practices), absolute imports via tsconfig paths.

│   │       ├── search-indexer-handler.ts

│   │       └── notification-dispatcher-handler.ts│   └── team-provider-info.json   # Environment config26. Provide incremental commits suggestions (logical grouping).

│   │

│   ├── observability/               # Observability│27. Provide any missing package.json scripts (build, lint, type-check, test:unit, test:integration, test:watch, seed, localstack:start, coverage, cdk:deploy).

│   │   ├── logger.ts                # Structured logging (pino)

│   │   ├── metrics.ts               # CloudWatch metrics (EMF)├── infrastructure/               # CDK infrastructure28. Provide SECURITY.md and high-level threat model summary.

│   │   └── tracing.ts               # X-Ray distributed tracing

│   ││   ├── bin/29. Provide README deltas for newly added advanced functionality.

│   └── utils/                       # Shared Utilities

│       ├── errors.ts                # Custom error classes│   │   └── app.ts                # CDK app entry

│       ├── validators.ts            # Zod validation schemas

│       └── helpers.ts               # Helper functions│   ├── stacks/INSTRUCTIONS FOR GENERATION:

│

├── test/                            # Tests│   │   ├── media-stack.ts        # MediaConvert + video pipeline- Use functional core / imperative shell.

│   ├── unit/                        # Unit tests

│   │   ├── domain/│   │   ├── search-stack.ts       # OpenSearch domain- Keep business logic pure & testable.

│   │   ├── application/

│   │   └── infrastructure/│   │   └── ...                   # Other CDK stacks- Avoid over-coupling AWS SDK calls inside domain layer (use adapters).

│   ├── integration/                 # Integration tests

│   │   ├── api/│   └── cdk.json- Prefer async/await; no unhandled promises.

│   │   └── database/

│   ├── e2e/                         # End-to-end tests│- Return idempotent handlers (safe retries).

│   │   └── playwright/

│   ├── performance/                 # Performance tests├── src/- Provide code in TypeScript with explicit types.

│   │   └── k6/

│   ├── fixtures/                    # Test fixtures│   ├── config/                   # Configuration management- Keep files small & cohesive.

│   ├── mocks/                       # Mock implementations

│   └── setup.ts                     # Test setup & config│   │   └── index.ts              # Environment config with Zod validation- Add TODO comments only where external service config is required.

│

├── docs/                            # Documentation│   │- For large sections output in batches if necessary.

│   ├── ARCHITECTURE_DIAGRAMS.md     # Architecture visuals

│   ├── API_ENDPOINTS.md             # Complete API reference│   ├── domain/                   # Domain layer (business logic)

│   ├── TESTING_COMMANDS.md          # Testing guide

│   ├── DEPLOYMENT_COMMANDS.md       # Deployment guide│   │   ├── entities/             # Domain entitiesSTART NOW by:

│   ├── PROJECT_SUMMARY.md           # Quick reference

│   ├── SECURITY.md                  # Security architecture│   │   │   └── index.ts          # User, Post, Comment, etc.1. Listing gaps vs current README.

│   ├── DATA_MODEL.md                # Data model details

│   ├── FEED_GENERATION.md           # Feed algorithm│   │   ├── repositories/         # Repository interfaces (ports)2. Proposing a prioritized implementation roadmap (milestones).

│   ├── VIDEO_PIPELINE.md            # Video processing

│   ├── LIVESTREAMING.md             # Live streaming setup│   │   │   └── index.ts3. Scaffolding missing critical interfaces & base entities.

│   ├── NOTIFICATIONS.md             # Notification system

│   └── ...│   │   └── services/             # Domain servicesThen proceed through the list systematically.

│

├── scripts/                         # Utility Scripts│   │       └── index.ts

│   ├── seed-data.ts                 # Database seeding

│   ├── deploy.ts                    # Deployment script│   │

│   └── cleanup.ts                   # Cleanup script

││   ├── application/              # Application layer (use cases)### Platform Vision

├── .github/                         # GitHub Configuration

│   └── workflows/│   │   ├── use-cases/

│       ├── test.yml                 # CI pipeline

│       ├── deploy-staging.yml       # Staging deployment│   │   │   ├── create-post.tsA social media platform combining:

│       └── deploy-production.yml    # Production deployment

││   │   │   ├── follow-user.ts- **Short & long-form videos** (YouTube-style)

├── .env.example                     # Environment variables template

├── package.json                     # Dependencies & scripts│   │   │   └── upload-video.ts- **Real-time social feeds** (Twitter-style)

├── pnpm-lock.yaml                   # Lock file

├── tsconfig.json                    # TypeScript configuration│   │   ├── services/             # Application services- **Live streaming** (Twitch-style)

├── jest.config.ts                   # Jest configuration

├── eslintrc.json                    # ESLint rules│   │   │   ├── post-service.ts- **AI-powered recommendations**

├── .prettierrc.json                 # Prettier config

├── docker-compose.yml               # LocalStack & DynamoDB local│   │   │   ├── user-service.ts- **Advanced moderation**

└── README.md                        # This file

```│   │   │   └── video-service.ts- **Real-time notifications**



---│   │   └── container.ts          # Dependency injection



## 📋 Prerequisites│   │### Key Differentiators



Before you begin, ensure you have the following installed:│   ├── infrastructure/           # Infrastructure layer (adapters)



### Required Software│   │   ├── persistence/✅ **Clean Architecture**: Domain-driven design with clear layer separation  



- **Node.js** >= 20.0.0 ([Download](https://nodejs.org/))│   │   │   └── dynamodb-repository.ts✅ **Type Safety**: Strict TypeScript with comprehensive type coverage  

- **pnpm** >= 8.0.0 (Install: `npm install -g pnpm`)

- **AWS CLI** >= 2.0 ([Install Guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html))│   │   ├── storage/✅ **AWS Native**: Leverages AWS managed services for scalability  

- **AWS Amplify CLI** >= 12.0 (Install: `npm install -g @aws-amplify/cli`)

- **AWS CDK CLI** >= 2.120 (Install: `npm install -g aws-cdk`)│   │   │   └── s3-storage.ts✅ **Observability**: Built-in logging, metrics, and distributed tracing  

- **Docker** ([Download](https://www.docker.com/)) - For LocalStack

- **Git** ([Download](https://git-scm.com/))│   │   ├── cache/✅ **Multi-Environment**: Dev, staging, production environments  



### AWS Account Setup│   │   │   └── redis-cache.ts✅ **Event-Driven**: Async workflows with SQS, SNS, EventBridge  



1. **Create AWS Account** (if you don't have one)│   │   ├── search/✅ **Serverless-First**: Lambda functions with auto-scaling  

2. **Configure AWS CLI:**

│   │   │   └── opensearch-client.ts

   ```powershell

   aws configure│   │   ├── media/---

   # Enter: AWS Access Key ID, Secret Access Key, Default region, Output format

   ```│   │   │   ├── mediaconvert-service.ts



3. **Configure Amplify CLI:**│   │   │   └── ivs-service.ts## 🏗️ Architecture



   ```powershell│   │   └── ml/

   amplify configure

   # Follow prompts to create IAM user and configure│   │       ├── personalize-service.ts### Layered Architecture

   ```

│   │       ├── rekognition-service.ts

4. **Verify Setup:**

│   │       └── comprehend-service.ts```

   ```powershell

   aws sts get-caller-identity│   │┌─────────────────────────────────────────────────┐

   amplify --version

   cdk --version│   ├── interfaces/               # Interface layer (API)│         Interfaces (API/GraphQL/Events)         │

   ```

│   │   ├── graphql/              # GraphQL resolvers│  GraphQL (AppSync) | REST (API Gateway+Lambda)  │

---

│   │   │   ├── resolvers/│       DynamoDB Streams | S3 Events              │

## 🚀 Getting Started

│   │   │   └── custom-resolvers/└─────────────────────┬───────────────────────────┘

### Quick Start (5 Steps)

│   │   ├── rest/                 # REST API handlers                      │

#### Step 1: Clone Repository

│   │   │   ├── handlers/┌─────────────────────▼───────────────────────────┐

```powershell

# Navigate to your projects directory│   │   │   ├── middleware/│         Application (Use Cases/Services)        │

cd c:\Users\nirma\Downloads\

│   │   │   └── server.ts│   Post Service | User Service | Video Service   │

# Clone the repository (or use existing folder)

cd social-flow-node-backend│   │   └── events/               # Event processors│  Timeline Fanout | Search Index | Moderation    │

```

│   │       ├── video-ingest-handler.ts└─────────────────────┬───────────────────────────┘

#### Step 2: Install Dependencies

│   │       ├── timeline-fanout-handler.ts                      │

```powershell

# Install all project dependencies│   │       └── notification-dispatcher-handler.ts┌─────────────────────▼───────────────────────────┐

pnpm install

│   ││          Domain (Entities/Services)             │

# This will install:

# - Runtime dependencies│   ├── observability/            # Observability layer│  User | Post | Comment | VideoJob | LiveStream  │

# - Development dependencies

# - AWS SDK packages│   │   ├── logger.ts             # Structured logging (pino)│    Value Objects | Domain Services | Rules      │

# - Testing frameworks

```│   │   ├── metrics.ts            # CloudWatch metrics (EMF)└─────────────────────┬───────────────────────────┘



#### Step 3: Configure Environment│   │   └── tracing.ts            # X-Ray tracing                      │



```powershell│   │┌─────────────────────▼───────────────────────────┐

# Copy environment template

cp .env.example .env│   └── utils/                    # Shared utilities│        Infrastructure (Adapters/Ports)          │



# Edit .env file with your configuration│       ├── errors.ts│  DynamoDB | S3 | Redis | SQS | SNS | OpenSearch │

# Use VS Code or any text editor

code .env│       ├── validators.ts│  MediaConvert | IVS | Personalize | Rekognition │

```

│       └── helpers.ts└─────────────────────────────────────────────────┘

**Key Environment Variables to Set:**

│```

```env

# AWS Configuration├── test/                         # Tests

AWS_REGION=us-east-1

AWS_ACCOUNT_ID=your-account-id│   ├── unit/### Single-Table DynamoDB Design



# Application│   ├── integration/

NODE_ENV=development

LOG_LEVEL=debug│   ├── e2e/```



# Database│   ├── performance/PK                    SK                          EntityType    GSI1PK    GSI1SK        GSI3PK           GSI3SK

DYNAMODB_TABLE_NAME=SocialFlow-Main-dev

│   └── setup.ts─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

# Storage

S3_BUCKET_UPLOADS=socialflow-uploads-dev│USER#<userId>         PROFILE                     USER          -         -             -                -

S3_BUCKET_TRANSCODED=socialflow-transcoded-dev

├── docs/                         # DocumentationUSER#<userId>         FOLLOWING#<targetId>        FOLLOW        -         -             -                -

# Cache

REDIS_HOST=localhost│   ├── ARCHITECTURE_DIAGRAMS.md  # Visual representationsUSER#<userId>         FOLLOWER#<sourceId>         FOLLOW        -         -             -                -

REDIS_PORT=6379

│   ├── API_ENDPOINTS.md          # Complete API referencePOST#<postId>         METADATA                    POST          POST      <createdAt>   USER#<authorId>  <createdAt>

# Search

OPENSEARCH_ENDPOINT=http://localhost:9200│   ├── TESTING_COMMANDS.md       # Testing guidePOST#<postId>         COMMENT#<commentId>         COMMENT       -         -             -                -

```

│   ├── DEPLOYMENT_COMMANDS.md    # Deployment proceduresPOST#<postId>         REACTION#<userId>           REACTION      -         -             -                -

#### Step 4: Initialize AWS Amplify

│   ├── PROJECT_SUMMARY.md        # Quick referenceTIMELINE#<userId>     POSTREF#<postId>#<ts>       TIMELINE      -         -             -                -

```powershell

# Initialize Amplify project│   ├── GRAPHQL_API.mdHASHTAG#<tag>         POSTREF#<postId>#<ts>       HASHTAG       HASHTAG#  <createdAt>   -                -

amplify init

│   ├── SECURITY.md```

# Prompts:

# ? Enter a name for the project: socialflow│   └── ...

# ? Initialize the project with the above configuration? Yes

# ? Select the authentication method: AWS profile│### Event-Driven Workflows

# ? Please choose the profile you want to use: default

├── scripts/                      # Utility scripts

# Add authentication (Cognito)

amplify add auth│   ├── seed-data.ts```mermaid

# Choose: Default configuration with social providers

# Add Google OAuth provider│   └── deploy.tsgraph LR



# Add GraphQL API (AppSync)│    A[User Upload] --> B[S3 Event]

amplify add api

# Choose: GraphQL├── .env.example                  # Environment variables template    B --> C[EventBridge]

# Use existing schema: src/interfaces/graphql/schema.graphql

├── package.json    C --> D[Video Ingest λ]

# Add storage (S3)

amplify add storage├── tsconfig.json    D --> E[MediaConvert]

# Choose: Content (Images, audio, video, etc.)

# Provide bucket names├── jest.config.ts    E --> F[Completion Event]



# Deploy Amplify resources├── docker-compose.yml            # LocalStack + DynamoDB local    F --> G[Transcode Complete λ]

amplify push --yes

```└── README.md    G --> H[Update DynamoDB]



#### Step 5: Deploy CDK Infrastructure```    G --> I[Invalidate CloudFront]



```powershell    G --> J[Send Notification]

# Bootstrap CDK (first time only)

cdk bootstrap aws://ACCOUNT-ID/REGION---```



# Deploy all CDK stacks

pnpm cdk:deploy --all



### Rollback Procedures- **pnpm** >= 8.0.0 (`npm install -g pnpm`)



```powershell---- **AWS CLI** >= 2.0 ([Install Guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html))

# View deployment history

amplify env list- **AWS Amplify CLI** >= 12.0 (`npm install -g @aws-amplify/cli`)



# Rollback Amplify resources## 🚢 Deployment- **AWS CDK CLI** >= 2.120 (`npm install -g aws-cdk`)

amplify env checkout production

amplify push --restore- **Docker** (for LocalStack) ([Download](https://www.docker.com/))



# Rollback CDK stacks### Deploy to Dev- **Git**

cdk deploy --previous-version



# Manual rollback (if needed)

pnpm deploy:rollback --version=v1.2.2```powershell### AWS Account Setup

```

# Push Amplify changes

### Post-Deployment

amplify push1. Create an AWS account if you don't have one

```powershell

# Invalidate CloudFront cache2. Configure AWS CLI with credentials:

aws cloudfront create-invalidation \

  --distribution-id EXXXXXXXXX \# Deploy CDK stacks   ```bash

  --paths "/*"

pnpm cdk:deploy   aws configure

# Verify deployment

pnpm deploy:verify:production   ```



# Monitor errors# Verify deployment3. Set up Amplify CLI:

pnpm logs:tail:production

```amplify status   ```bash



---```   amplify configure



## 📚 API Documentation   ```



### GraphQL API### Deploy to Production



**Endpoint:**---



```text```powershell

https://YOUR_APPSYNC_API_ID.appsync-api.us-east-1.amazonaws.com/graphql

```# Switch to production environment## 🚀 Getting Started



**Authentication:**amplify env checkout prod



- **Cognito User Pools**: JWT token in `Authorization` header### 1. Clone the Repository

- **API Key**: For public/unauthenticated queries

- **IAM**: For server-to-server# Deploy with confirmation



**Sample Queries:**amplify push --yes```bash



```graphqlcd c:\Users\nirma\Downloads\

# Get current user

query GetMe {# Deploy CDK with all stacks# The backend is already created at: social-flow-node-backend

  me {

    idpnpm cdk:deploy --allcd social-flow-node-backend

    username

    email```

    profile {

      displayName# Invalidate CloudFront cache

      avatarUrl

      bioaws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"### 2. Install Dependencies

    }

    stats {```

      followersCount

      followingCount```bash

      postsCount

    }### CI/CD Pipelinepnpm install

  }

}```



# Get user timelineGitHub Actions workflow (`.github/workflows/deploy.yml`):

query GetTimeline($cursor: String, $limit: Int = 20) {

  timeline(cursor: $cursor, limit: $limit) {### 3. Configure Environment

    items {

      id- **Automated Testing** - Runs on every PR

      content

      author {- **Staging Deployment** - Auto-deploy on main branch```bash

        username

        profile {- **Production Deployment** - Manual approval requiredcp .env.example .env

          displayName

          avatarUrl- **Rollback Support** - Automated rollback on failure# Edit .env with your configuration

        }

      }```

      media {

        type---

        url

        thumbnailUrl### 4. Initialize Amplify

      }

      stats {## 📚 API Documentation

        likesCount

        commentsCount```bash

        repostsCount

      }### GraphQL API# Initialize Amplify backend

      createdAt

    }amplify init

    nextCursor

    hasMoreAccess GraphQL Playground:

  }

}# Follow the prompts:



# Create post```text# - Environment name: dev

mutation CreatePost($input: CreatePostInput!) {

  createPost(input: $input) {https://YOUR_APPSYNC_API_ID.appsync-api.REGION.amazonaws.com/graphql# - Default editor: VS Code

    id

    content```# - AWS Profile: default (or your profile name)

    createdAt

  }```

}

### REST API Endpoints

# Subscribe to notifications

subscription OnNotification {### 5. Add Amplify Categories

  onNotification {

    idBase URL: `https://API_ID.execute-api.REGION.amazonaws.com/STAGE`

    type

    title```bash

    message

    data#### Media Endpoints# Add authentication (Cognito)

    createdAt

  }amplify add auth

}

``````text



**For complete API reference, see:**POST   /media/upload-url        # Get presigned upload URL# Add GraphQL API (AppSync)



- [API Endpoints Documentation](./docs/API_ENDPOINTS.md)POST   /media/transcode/callback # MediaConvert webhookamplify add api

- [GraphQL Schema](./src/interfaces/graphql/schema.graphql)

GET    /media/:id/status         # Get transcode status

### REST API

```# Add storage (S3 buckets)

**Base URL:**

amplify add storage

```text

https://API_ID.execute-api.us-east-1.amazonaws.com/prod#### Live Streaming

```

# Push to create cloud resources

**Endpoints:**

```textamplify push

#### Media Management

POST   /live/channels            # Create IVS channel```

```http

POST   /media/upload-urlGET    /live/channels/:id        # Get channel details

GET    /media/:id/status

DELETE /media/:idPOST   /live/channels/:id/start  # Start stream### 6. Bootstrap CDK (First Time Only)

```

POST   /live/channels/:id/end    # End stream

#### Live Streaming

``````bash

```http

POST   /live/channelscdk bootstrap aws://ACCOUNT-ID/REGION

GET    /live/channels/:id

POST   /live/channels/:id/start#### Admin```

POST   /live/channels/:id/stop

DELETE /live/channels/:id

```

```text### 7. Deploy CDK Stacks

#### Admin

GET    /admin/health             # Health check

```http

GET    /admin/healthGET    /admin/metrics            # Platform metrics```bash

GET    /admin/metrics

GET    /admin/users```# Deploy all custom infrastructure

POST   /admin/moderate

```pnpm cdk:deploy



**Example Request:**For complete API documentation, see:```



```powershell

# Get presigned upload URL

curl -X POST https://api.socialflow.com/media/upload-url \- [API Endpoints Reference](./docs/API_ENDPOINTS.md)### 8. Generate GraphQL Types

  -H "Authorization: Bearer $TOKEN" \

  -H "Content-Type: application/json" \- [GraphQL API Guide](./docs/GRAPHQL_API.md)

  -d '{

    "fileName": "video.mp4",```bash

    "contentType": "video/mp4",

    "fileSize": 52428800---pnpm generate:graphql

  }'

``````



### WebSocket API## 📊 Observability



**Real-time features via WebSocket:**---



- Live chat### Logging

- Notifications

- Presence (online/offline)## ⚙️ Environment Setup

- Typing indicators

Structured JSON logs with pino:

**Connection:**

### Environment Variables

```javascript

const ws = new WebSocket('wss://ws.socialflow.com?token=JWT_TOKEN');```typescript



ws.onmessage = (event) => {import { logger } from '@observability/logger.js';Copy `.env.example` to `.env` and configure:

  const data = JSON.parse(event.data);

  console.log('Received:', data);

};

```logger.info({ userId, action }, 'User performed action');```env



---logger.error({ error, context }, 'Operation failed');# Core



## 📊 Observability & Monitoring```NODE_ENV=development



### LoggingREGION=us-east-1



**Structured JSON logging with Pino:**### MetricsLOG_LEVEL=info



```typescript

import { logger } from '@observability/logger';

CloudWatch metrics with EMF:# Cognito (from Amplify)

logger.info({ userId, action }, 'User performed action');

logger.error({ error, context }, 'Operation failed');COGNITO_USER_POOL_ID=

logger.debug({ data }, 'Debug information');

``````typescriptCOGNITO_CLIENT_ID=



**Log Levels:** `trace`, `debug`, `info`, `warn`, `error`, `fatal`import { metricsService } from '@observability/metrics.js';COGNITO_IDENTITY_POOL_ID=



### Metrics



**CloudWatch Metrics with EMF:**await metricsService.recordLatency('API.CreatePost', 150);# DynamoDB



```typescriptawait metricsService.recordError('Video.Transcode', 'TimeoutError');DYNAMODB_TABLE_MAIN=SocialFlow-Main-dev

import { metrics } from '@observability/metrics';

```

// Record custom metrics

await metrics.recordLatency('API.CreatePost', 150);# S3 Buckets

await metrics.recordCount('Posts.Created', 1);

await metrics.recordError('Video.Transcode', 'TimeoutError');### TracingS3_BUCKET_UPLOADS=socialflow-uploads-dev

```

S3_BUCKET_TRANSCODED=socialflow-transcoded-dev

**Key Metrics:**

X-Ray distributed tracing:

- API latency (P50, P95, P99)

- Error rates# ... (see .env.example for full list)

- Request counts

- DynamoDB capacity```typescript```

- Lambda duration

- MediaConvert job success rateimport { trace } from '@observability/tracing.js';



### Tracing### Multi-Environment Setup



**X-Ray distributed tracing:**@trace('ProcessVideo')



```typescriptasync processVideo(videoId: string) {```bash

import { trace } from '@observability/tracing';

  // Function automatically traced# Create staging environment

@trace('ProcessVideo')

async processVideo(videoId: string) {}amplify env add staging

  // Function automatically traced with X-Ray

}```

```

# Create production environment

### Dashboards

### Dashboardsamplify env add prod

**CloudWatch Dashboards:**



- **API Performance**: Latency, errors, request rates

- **Database**: DynamoDB read/write capacity, throttlesCloudWatch dashboards are automatically created for:# Switch between environments

- **Media Pipeline**: Transcoding jobs, success rate, duration

- **Search**: OpenSearch query performance, index healthamplify env checkout dev

- **Infrastructure**: Lambda invocations, errors, throttles

- API latency & error ratesamplify env checkout staging

**Access Dashboards:**

- DynamoDB throttles & capacityamplify env checkout prod

```powershell

# Open CloudWatch console- Lambda invocations & duration```

aws cloudwatch list-dashboards

- MediaConvert job success rate

# View metrics

pnpm metrics:view- OpenSearch query performance---

```



### Alerts

---## 💻 Development

**CloudWatch Alarms:**



- API error rate > 1%

- P95 latency > 500ms## 📖 Documentation### Local Development

- DynamoDB throttling

- Lambda errors

- MediaConvert job failures

- OpenSearch cluster red statusComprehensive documentation is available in the `docs/` directory:```bash



**SNS Alert Topics:**# Start API server in watch mode



- Critical: PagerDuty integration### Core Documentationpnpm dev:api

- Warning: Email notifications

- Info: Slack notifications



---- [**Architecture Diagrams**](./docs/ARCHITECTURE_DIAGRAMS.md) - Visual representations of system architecture# Run TypeScript compiler in watch mode



## 📖 Documentation- [**Project Summary**](./docs/PROJECT_SUMMARY.md) - Quick reference and executive summarypnpm dev:watch



Comprehensive documentation is available in the `docs/` directory:- [**API Endpoints**](./docs/API_ENDPOINTS.md) - Complete API reference (GraphQL, REST, WebSocket)



### Core Documentation- [**Testing Commands**](./docs/TESTING_COMMANDS.md) - Comprehensive testing guide# Start LocalStack for AWS emulation



- **[Architecture Diagrams](./docs/ARCHITECTURE_DIAGRAMS.md)** - Visual system architecture- [**Deployment Commands**](./docs/DEPLOYMENT_COMMANDS.md) - Deployment procedures for all environmentspnpm localstack:start

- **[Project Summary](./docs/PROJECT_SUMMARY.md)** - Quick reference guide

- **[API Endpoints](./docs/API_ENDPOINTS.md)** - Complete API reference```

- **[Testing Guide](./docs/TESTING_COMMANDS.md)** - Testing strategies & commands

- **[Deployment Guide](./docs/DEPLOYMENT_COMMANDS.md)** - Deployment procedures### Additional Documentation



### Feature Documentation### Code Quality



- **[GraphQL API](./docs/GRAPHQL_API.md)** - GraphQL schema & resolvers- [GraphQL API Guide](./docs/GRAPHQL_API.md)

- **[Data Model](./docs/DATA_MODEL.md)** - DynamoDB schema & access patterns

- **[Security](./docs/SECURITY.md)** - Security architecture & threat model- [Data Model](./docs/DATA_MODEL.md)```bash

- **[Feed Generation](./docs/FEED_GENERATION.md)** - Feed algorithm details

- **[Video Pipeline](./docs/VIDEO_PIPELINE.md)** - Video processing workflow- [Security Architecture](./docs/SECURITY.md)# Run linter

- **[Live Streaming](./docs/LIVESTREAMING.md)** - Live streaming setup

- **[Notifications](./docs/NOTIFICATIONS.md)** - Notification system- [Feed Generation](./docs/FEED_GENERATION.md)pnpm lint

- **[Search & Discovery](./docs/SEARCH_DISCOVERY.md)** - Search implementation

- **[Analytics](./docs/ANALYTICS_INSIGHTS.md)** - Analytics & metrics- [Video Pipeline](./docs/VIDEO_PIPELINE.md)

- **[Billing](./docs/BILLING_SUBSCRIPTIONS.md)** - Subscription & billing

- [Live Streaming](./docs/LIVESTREAMING.md)# Fix linting issues

### Development Guides

- [Notifications](./docs/NOTIFICATIONS.md)pnpm lint:fix

- **[Contributing](./docs/CONTRIBUTING.md)** - Contribution guidelines

- **[Code Style](./docs/CODE_STYLE.md)** - Coding standards- [Search & Discovery](./docs/SEARCH_DISCOVERY.md)

- **[ADR (Architecture Decision Records)](./docs/adr/)** - Design decisions

- [Analytics & Insights](./docs/ANALYTICS_INSIGHTS.md)# Format code

---

- [Billing & Subscriptions](./docs/BILLING_SUBSCRIPTIONS.md)pnpm format

## 🤝 Contributing



We welcome contributions! Please follow these guidelines:

---# Type check

1. **Fork the repository**

2. **Create a feature branch** (`git checkout -b feature/amazing-feature`)pnpm type-check

3. **Make your changes** following our code style

4. **Write tests** for new functionality## 🤝 Contributing```

5. **Run tests** (`pnpm test`)

6. **Commit your changes** (`git commit -m 'feat: add amazing feature'`)

7. **Push to branch** (`git push origin feature/amazing-feature`)

8. **Open a Pull Request**Contributions are welcome! Please read our [Contributing Guide](./docs/CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.### Pre-commit Hooks



**Before submitting:**



- Ensure all tests pass---Husky is configured to run linting and formatting before commits:

- Update documentation

- Follow conventional commits

- Add changeset if needed

## 📄 License```bash

For detailed guidelines, see [CONTRIBUTING.md](./docs/CONTRIBUTING.md)

git commit -m "feat: add new feature"

---

MIT License - see [LICENSE](./LICENSE) file for details# Automatically runs: lint-staged

## 📄 License

```

This project is licensed under the **MIT License** - see the [LICENSE](./LICENSE) file for details.

---

---

---

## 👥 Contributors

## 👥 Contributors

### Core Team

## 🧪 Testing

- **Nirmal Meena** - Lead Developer & Architect

- **Architecture** - Clean Architecture + DDD patterns- **Lead Developer**: Nirmal Meena

- **Infrastructure** - AWS Amplify + CDK

- **Architecture**: Clean Architecture + DDD patterns### Run Tests

### Special Thanks

- **Infrastructure**: AWS Amplify + CDK

- AWS Solutions Architects

- Open source community```bash

- All contributors

---# Run all tests

---

pnpm test

## 🙏 Acknowledgments

## 🙏 Acknowledgments

Built with modern TypeScript patterns and AWS best practices to create a production-ready, enterprise-grade, scalable social media platform backend.

# Run tests in watch mode

**Technologies & Tools:**

Built with modern TypeScript patterns and AWS best practices to create a production-ready, scalable social media platform backend.pnpm test:watch

- TypeScript, Node.js, AWS Services

- Clean Architecture, Domain-Driven Design

- Event-Driven Architecture, Serverless

- Comprehensive Testing & CI/CD---# Run with coverage



---pnpm test:coverage



## 📞 Support## 📞 Support



### Get Help# Run integration tests



- **📖 Documentation**: [docs/](./docs/)- **Issues**: [GitHub Issues](https://github.com/nirmal-mina/social-flow-node/issues)pnpm test:integration

- **🐛 Issues**: [GitHub Issues](https://github.com/nirmal-mina/social-flow-node/issues)

- **💬 Discussions**: [GitHub Discussions](https://github.com/nirmal-mina/social-flow-node/discussions)- **Documentation**: [docs/](./docs/)```

- **📧 Email**: support@socialflow.com

- **Email**: support@socialflow.com

### Community

### Test Structure

- **Slack**: [Join our Slack](https://socialflow.slack.com)

- **Twitter**: [@socialflow](https://twitter.com/socialflow)---

- **Blog**: [blog.socialflow.com](https://blog.socialflow.com)

```typescript

---

**Made with ❤️ using TypeScript, Node.js, and AWS**// Example unit test

<p align="center">

  <strong>Made with ❤️ using TypeScript, Node.js, and AWS</strong>describe('PostValidationService', () => {

</p>  it('should validate post content', () => {

    const service = new PostValidationService();

<p align="center">    const text = 'Hello world';

  <a href="#top">⬆️ Back to Top</a>    const media = [];

</p>    const hashtags = ['test'];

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
