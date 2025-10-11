# 🎬 Social Flow — Enterprise Social Media Platform (YouTube + Twitter Hybrid)

Welcome to Social Flow — a production-grade backend that blends the best of long-form video platforms (think YouTube) with fast, social micro-posting (think Twitter), enhanced with live streaming capabilities and a full suite of creator and community tools.

This README presents a complete, well-designed, and user-friendly overview of the project, its features, how to get started, and how to contribute. It intentionally focuses on features, user experience, developer workflows, and operational guidance. Visual placeholders and animated suggestions are provided for richer documentation and marketing materials.

---

## What is Social Flow?

Social Flow is a next-generation, enterprise-ready backend platform that combines:

- Full-featured long-form video support: uploads, adaptive transcoding, HLS/DASH playback, thumbnails, chapters, captions, and offline support for premium users.
- Fast social interactions: micro-posts, threaded comments, reactions, reposts, mentions, hashtags, bookmarks, follows and timelines optimized for real-time and algorithmic delivery.
- Live streaming: low-latency broadcasts with chat, moderation, clips, DVR and stream recording.
- Monetization & creator tools: subscriptions, donations, creator payouts, analytics, and ad integration.

In short: Social Flow enables creators and communities to publish long-form videos, short posts, and host live events — all from a single, scalable backend.

---

## Key Features (at-a-glance)

- Video platform
  - Chunked/resumable uploads for large files
  - Automatic transcoding (240p → 4K) and multiple bitrate outputs
  - HLS/DASH adaptive streaming, thumbnails, chapters, captions (VTT/SRT)
  - Resume playback, watch history, and watch-time analytics
- Social
  - Posts (rich text up to 5k chars), replies, nested comments (infinite depth)
  - Reactions (multi-emote), repost/quote, bookmarking
  - Mentions, hashtags, and tag search
  - Follow/unfollow, block/mute, privacy settings (public/private)
- Live
  - Low-latency live video (IVS-style), chat via WebSocket
  - Subscriber-only chat, slow mode, clip creation, DVR
  - Stream key management and secure ingestion
- Discovery & Recommendations
  - Trending, personalized "For You" feed, topic and tag-based feeds
  - Full-text search and tag autocomplete
- Monetization
  - Subscription tiers, micro-donations (super chat), creator payouts
  - Billing events and reporting for creators
- Moderation & Safety
  - Automated content moderation pipelines (images, video frames, text)
  - Rate-limiting, spam detection, abuse reporting and moderator review queues
- Observability & Operations
  - Metrics for video and social events, logs, tracing and dashboards
  - Background job processing with retries and dead-letter handling

---

## Experience & UX (animated, modern UI suggestions)

Make the UX delightful and animated to highlight the platform's hybrid nature:

- Home timeline animation: smooth card reveal with like/follow micro-interactions and skeleton loaders while fetching personalized content.
- Video cards: autoplay muted preview, hover scrub scrubber, animated thumbnails that show 3-frame previews.
- Live indicators: pulsing red "Live" badge, viewer count that increments smoothly, animated chat bubbles for incoming messages.
- Post composer: rich-text toolbar with emoji picker, hashtag suggestions, mention autofill, and upload progress with animated progress bar.
- Reactions: floating reaction explosions (subtle), animated counters that increment with a soft bounce.

Add short, optimized GIFs or WebM clips for each: e.g., `assets/gifs/timeline-preview.gif`, `assets/gifs/video-hover.webm`, `assets/gifs/live-badge.gif`.

---

## Project Structure (developer view)

The repository follows a clean, layered layout that keeps business logic decoupled from platform adapters and interface code:

- src/domain — core entities and value objects (User, Post, Video, Comment, Reaction, Livestream, Subscription)
- src/application — use cases and orchestration (UploadVideo, PublishPost, StartStream, CreateClip, SendNotification)
- src/infrastructure — adapters for external systems (storage, database, queue, search, cache)
- src/interfaces — API entrypoints (REST controllers, GraphQL resolvers, WebSocket handlers)
- scripts/ — helper scripts (seed-data, deploy steps)
- infrastructure/ — IaC for cloud resources (CDK stacks and helpers)
- test/ — unit, integration, e2e and performance tests

This separation makes it easy to test the core logic without cloud dependencies and to swap adapters (for LocalStack or real AWS) when needed.

---

## Quick Start (local dev)

Prerequisites (Windows PowerShell):

- Node.js 20.x or newer
- pnpm 8.x or newer
- Docker (for test infra and localstack)
- Optional: AWS CLI, Amplify CLI, CDK if you plan to deploy to AWS

Create local environment and run:

```powershell
# 1. Install dependencies
pnpm install

# 2. Copy environment variables and edit
Copy-Item .env.example .env
# then edit .env with required values (JWT secrets, local DB endpoints, etc.)

# 3. Start local infra (Redis, OpenSearch, DynamoDB, LocalStack)
pnpm docker:test:up

# 4. Run dev API (TypeScript watch mode)
pnpm run dev:api

# 5. Run tests
pnpm test
```

Notes:
- See `.env.example` for the minimum variables required. Add TODO comments in code where an external service config or secrets are required.
- `pnpm docker:test:up` uses `docker-compose.test.yml` to bring up required services for integration tests.


---

## NPM Scripts (recommended)

- pnpm run dev:api — run the API in dev mode (ts-node / nodemon)
- pnpm run dev:watch — compile in watch mode
- pnpm run build — build production artifacts
- pnpm start — run built server
- pnpm test — run Jest tests
- pnpm test:unit — unit tests
- pnpm test:integration — integration tests
- pnpm test:e2e — end-to-end (Playwright)
- pnpm test:coverage — run coverage and generate HTML report
- pnpm docker:test:up / pnpm docker:test:down — start/stop test infra
- pnpm seed — seed DB with demo/test data
- pnpm cdk:deploy / pnpm cdk:destroy — deploy CDK stacks (if configured)

If any of these scripts are missing from `package.json`, I can add them on request.

---

## Secrets & Config (brief)

Minimum secrets/config required for local development:

- JWT_SECRET — secret for signing JWT access tokens
- JWT_ACCESS_EXPIRY, JWT_REFRESH_EXPIRY — durations (e.g. 15m / 30d)
- DYNAMODB_TABLE_NAME — DynamoDB table name (or LocalStack endpoint)
- REDIS_HOST, REDIS_PORT — caching
- OPENSEARCH_ENDPOINT — search endpoint for local tests/dev
- S3 buckets or local mock S3 endpoint for uploads

Add TODO comments in files that require cloud credentials or 3rd-party API keys so contributors know where to configure them.

---

## Data Models (short summary)

Examples of primary domain entities and their minimal shapes (TypeScript types):

- User { id, username, displayName, bio, avatarUrl, verified, createdAt }
- Post { id, authorId, text, media[], hashtags[], mentions[], createdAt, visibility }
- Video { id, authorId, title, description, duration, thumbnails[], sources[], status }
- Comment { id, authorId, postId, parentId?, text, reactions[], createdAt }
- Livestream { id, channelId, title, startedAt, endedAt?, viewersCount }
- Reaction { id, userId, targetType, targetId, type }

These model shapes are intentionally minimal here — actual DTOs and persistence schemas live in `src/domain`.

---

## Persistence & Access Patterns (single-table DynamoDB summary)

For high scale the system uses single-table DynamoDB patterns (PK/SK) with access patterns tailored to reads like user timelines, post retrieval, comment threads and trending queries. Implement adapters in `src/infrastructure/persistence` that map domain entities to PK/SK items and encapsulate query patterns.

Include integration tests that run against LocalStack DynamoDB to validate those access patterns.

---

## Testing Strategy

- Unit tests for domain logic and pure use-cases (fast, isolated)
- Integration tests for adapters (DynamoDB, S3, OpenSearch) — run with docker-compose/test infra
- E2E tests for API flows (Playwright for UI flows or HTTP-based flows)
- Performance smoke tests (k6) for critical paths: publish post, upload start, feed fetch
- Add CI workflows to run unit tests and integration tests in separate jobs with service containers

---

## Observability & Metrics

- Track events: view_start, view_complete, post_published, like, comment, follow, search_query
- Expose summary metrics: P99 publish latency, feed generation latency, transcoding time distributions
- Correlate traces (X-Ray / OpenTelemetry) from API through background jobs to storage

---

## Security & Hardening (high-level)

- Signed JWTs with short-lived access tokens and rotating refresh tokens
- Input validation with Zod for all inbound DTOs and strict sanitization of rich text
- Rate limiting per IP and per authenticated user; higher tiers get higher quotas
- Content moderation: automated checks (image/video frame labels) + manual review queue
- Secrets stored in a managed secrets store (Secrets Manager) for production
- Enforce HTTPS and secure headers (CSP, HSTS). Use WAF to protect from common web attacks

For a top-level threat summary file, see `docs/SECURITY.md` (I can create this file with a concise threat model on request).

---

## Roadmap & Priorities (recommended)

1. Core domain & tests: finalize domain models and pure use-cases. Add unit tests.
2. Persistence adapters & integration tests: DynamoDB single-table adapters + LocalStack tests.
3. Upload & processing pipeline: chunked uploads, event handling, MediaConvert integration.
4. Feed & recommendation: index to OpenSearch, basic personalized ranking, cached feeds.
5. Live streaming & chat: secure keys, IVS/RTMP ingestion, WebSocket chat.
6. Monetization & billing: subscription lifecycle and payouts.
7. Production hardening: infra as code, metrics, alarms, and disaster recovery tests.

---

## Contributing

- Follow the code style: strict TypeScript, ESLint rules, Prettier.
- Add unit tests for new domain logic and integration tests when adapters change.
- Keep the core domain pure and side-effect free: external calls should be handled by infrastructure adapters.
- Create a PR for each feature with a clear description, test plan, and ideally a demo or recorded GIF.

---

## Assets & Animated Documentation (how to add)

To make documentation visually rich and animated, add small GIFs or WebM files (200–400KB optimized) to `docs/assets/` and reference them inline in README or the documentation site. Useful animations:

- `docs/assets/gifs/timeline-preview.gif` — shows feed reveal and reactions
- `docs/assets/gifs/video-hover.webm` — hover-scrub and thumbnail play
- `docs/assets/gifs/live-badge.gif` — live indicator and viewer counter

Add a short `docs/ANIMATIONS.md` explaining how to generate optimized GIFs and where to place them.

---

## Next steps I can do for you

- Replace the current `README.md` with this polished version (I kept the original intact).
- Create `docs/SECURITY.md` with a high-level threat model and secure defaults.
- Add missing package.json scripts and CI workflow templates.
- Generate small demo GIFs or placeholders and wire them into `docs/`.

Tell me which of the next steps you want me to take and I'll implement them. If you'd like edits to tone or length (shorter, marketing-style, or ultra-technical), say the tone and I'll adapt.

---

Completion note: I created `README.GENERATED.md` — review it and tell me if you'd like it applied to `README.md` or further edits.
