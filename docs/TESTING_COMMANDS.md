# Testing Commands - Complete Reference

## Table of Contents

1. [Quick Start](#quick-start)
2. [Unit Tests](#unit-tests)
3. [Integration Tests](#integration-tests)
4. [E2E Tests](#e2e-tests)
5. [Performance Tests](#performance-tests)
6. [Coverage Reports](#coverage-reports)
7. [Test by Component](#test-by-component)
8. [Continuous Testing](#continuous-testing)
9. [Troubleshooting](#troubleshooting)

---

## Quick Start

### Run All Tests

```powershell
# Run complete test suite
pnpm test

# Run all tests with coverage
pnpm test:coverage

# Run all test types (unit + integration + e2e)
pnpm test:all
```

### Expected Output

```
Test Suites: 200+ passed, 200+ total
Tests:       272+ passed, 272+ total
Snapshots:   0 total
Time:        ~5s
Coverage:    85%+
```

---

## Unit Tests

Unit tests verify individual functions, methods, and classes in isolation.

### Run All Unit Tests

```powershell
# Run all unit tests
pnpm test:unit

# Run unit tests in watch mode
pnpm test:watch

# Run specific test suite
pnpm test src/domain/value-objects/email.test.ts

# Run tests matching pattern
pnpm test --testNamePattern="Email"
```

### Test by Layer

#### Domain Layer Tests

```powershell
# Test all value objects (194 tests)
pnpm test src/domain/value-objects

# Test specific value object
pnpm test src/domain/value-objects/email.test.ts
pnpm test src/domain/value-objects/username.test.ts
pnpm test src/domain/value-objects/password.test.ts
pnpm test src/domain/value-objects/url.test.ts
pnpm test src/domain/value-objects/money.test.ts
pnpm test src/domain/value-objects/identifier.test.ts

# Test domain services (57 tests)
pnpm test src/domain/services

# Test entities (21 tests)
pnpm test src/domain/entities
```

#### Application Layer Tests

```powershell
# Test all use cases
pnpm test src/application/use-cases

# Test specific use case categories
pnpm test src/application/use-cases/auth
pnpm test src/application/use-cases/posts
pnpm test src/application/use-cases/videos
pnpm test src/application/use-cases/feeds
pnpm test src/application/use-cases/notifications
pnpm test src/application/use-cases/search
pnpm test src/application/use-cases/analytics
pnpm test src/application/use-cases/billing
pnpm test src/application/use-cases/livestreams

# Test application services
pnpm test src/application/services/auth-service
pnpm test src/application/services/feed-service
pnpm test src/application/services/video-service
```

#### Infrastructure Layer Tests

```powershell
# Test persistence layer
pnpm test src/infrastructure/persistence

# Test cache layer
pnpm test src/infrastructure/cache

# Test storage layer
pnpm test src/infrastructure/storage

# Test auth layer
pnpm test src/infrastructure/auth

# Test messaging layer
pnpm test src/infrastructure/messaging

# Test media layer
pnpm test src/infrastructure/media
```

#### Interface Layer Tests

```powershell
# Test GraphQL resolvers
pnpm test src/interfaces/graphql

# Test event handlers
pnpm test src/interfaces/events

# Test WebSocket handlers
pnpm test src/interfaces/websocket
```

### Utility Tests

```powershell
# Test error handling
pnpm test src/utils/errors

# Test validation
pnpm test src/utils/validation

# Test observability
pnpm test src/observability
```

---

## Integration Tests

Integration tests verify interactions between components, databases, and external services.

### Setup Test Environment

```powershell
# Start test infrastructure (DynamoDB, Redis, OpenSearch)
docker-compose -f docker-compose.test.yml up -d

# Verify services are running
docker-compose -f docker-compose.test.yml ps

# View logs
docker-compose -f docker-compose.test.yml logs -f
```

### Run Integration Tests

```powershell
# Run all integration tests
pnpm test:integration

# Run specific integration test suites
pnpm test test/integration/api
pnpm test test/integration/database
pnpm test test/integration/cache
pnpm test test/integration/auth
pnpm test test/integration/video-pipeline
pnpm test test/integration/search
```

### Test Specific Features

#### Authentication Flow

```powershell
# Test complete auth flow
pnpm test test/integration/auth/login.test.ts
pnpm test test/integration/auth/register.test.ts
pnpm test test/integration/auth/refresh-token.test.ts
pnpm test test/integration/auth/mfa.test.ts
pnpm test test/integration/auth/social-login.test.ts
```

#### Post Creation & Retrieval

```powershell
# Test post operations
pnpm test test/integration/posts/create-post.test.ts
pnpm test test/integration/posts/update-post.test.ts
pnpm test test/integration/posts/delete-post.test.ts
pnpm test test/integration/posts/get-post.test.ts
```

#### Video Pipeline

```powershell
# Test video upload and processing
pnpm test test/integration/video/upload.test.ts
pnpm test test/integration/video/transcoding.test.ts
pnpm test test/integration/video/playback.test.ts
```

#### Feed Generation

```powershell
# Test feed assembly
pnpm test test/integration/feeds/home-timeline.test.ts
pnpm test test/integration/feeds/video-feed.test.ts
pnpm test test/integration/feeds/hashtag-feed.test.ts
pnpm test test/integration/feeds/user-feed.test.ts
```

#### Search & Discovery

```powershell
# Test search functionality
pnpm test test/integration/search/posts.test.ts
pnpm test test/integration/search/users.test.ts
pnpm test test/integration/search/hashtags.test.ts
```

### Cleanup Test Environment

```powershell
# Stop test infrastructure
docker-compose -f docker-compose.test.yml down

# Remove volumes (clean slate)
docker-compose -f docker-compose.test.yml down -v
```

---

## E2E Tests

End-to-end tests verify complete user flows using a real browser.

### Setup

```powershell
# Install Playwright browsers (first time only)
pnpx playwright install

# Install specific browser
pnpx playwright install chromium
pnpx playwright install firefox
pnpx playwright install webkit
```

### Run E2E Tests

```powershell
# Run all E2E tests (headless)
pnpm test:e2e

# Run with visible browser
pnpm test:e2e:headed

# Run in debug mode
pnpm test:e2e:debug

# Run with UI mode (interactive)
pnpm test:e2e:ui

# Run specific browser
pnpx playwright test --project=chromium
pnpx playwright test --project=firefox
pnpx playwright test --project=webkit

# Run specific test file
pnpx playwright test test/e2e/auth-flow.spec.ts
pnpx playwright test test/e2e/post-creation.spec.ts
pnpx playwright test test/e2e/video-upload.spec.ts
```

### E2E Test Suites

```powershell
# User authentication flow
pnpx playwright test test/e2e/auth-flow.spec.ts

# Post creation and engagement
pnpx playwright test test/e2e/post-creation.spec.ts

# Video upload and playback
pnpx playwright test test/e2e/video-upload.spec.ts

# Live streaming
pnpx playwright test test/e2e/livestream.spec.ts

# User profile and settings
pnpx playwright test test/e2e/user-profile.spec.ts

# Search and discovery
pnpx playwright test test/e2e/search.spec.ts

# Notifications
pnpx playwright test test/e2e/notifications.spec.ts

# Subscription and billing
pnpx playwright test test/e2e/subscription.spec.ts
```

### Playwright Reports

```powershell
# View last test report
pnpx playwright show-report

# Generate and view report
pnpx playwright test --reporter=html
```

---

## Performance Tests

Performance tests measure system behavior under load using k6.

### Prerequisites

```powershell
# Install k6 (Windows using Chocolatey)
choco install k6

# Verify installation
k6 version
```

### Run Performance Tests

```powershell
# Run all performance tests
pnpm perf:all

# Run feed generation performance test
pnpm perf:feed
k6 run test/performance/feed-generation.test.js

# Run video upload performance test
pnpm perf:video
k6 run test/performance/video-upload.test.js

# Run with custom VUs (virtual users) and duration
k6 run --vus 100 --duration 30s test/performance/feed-generation.test.js
k6 run --vus 50 --duration 60s test/performance/video-upload.test.js
```

### Performance Test Scenarios

#### Feed Latency Test

```powershell
# Test feed generation with various loads
k6 run --vus 10 --duration 10s test/performance/feed-latency.test.js
k6 run --vus 50 --duration 30s test/performance/feed-latency.test.js
k6 run --vus 100 --duration 60s test/performance/feed-latency.test.js

# Smoke test (minimal load)
k6 run --vus 1 --duration 10s test/performance/feed-latency.test.js

# Load test (expected load)
k6 run --vus 50 --duration 300s test/performance/feed-latency.test.js

# Stress test (beyond capacity)
k6 run --vus 200 --duration 300s test/performance/feed-latency.test.js

# Spike test (sudden increase)
k6 run --stage 10s:10 --stage 10s:100 --stage 10s:10 test/performance/feed-latency.test.js
```

#### Video Publish Throughput

```powershell
# Test video publishing throughput
k6 run test/performance/video-publish-throughput.test.js

# Custom stages
k6 run --stage 30s:10 --stage 60s:50 --stage 30s:0 test/performance/video-publish-throughput.test.js
```

#### API Endpoint Tests

```powershell
# Test GraphQL endpoint
k6 run test/performance/graphql-api.test.js

# Test REST endpoints
k6 run test/performance/rest-api.test.js

# Test WebSocket connections
k6 run test/performance/websocket.test.js
```

### Performance Metrics

Expected thresholds:

```javascript
// Feed assembly
P95 latency: < 180ms (warm cache)
P99 latency: < 250ms

// Write operations
P95 latency: < 150ms
P99 latency: < 220ms

// Video publish pipeline
Median: < 3 minutes (4K video)
P95: < 5 minutes
```

---

## Coverage Reports

### Generate Coverage

```powershell
# Generate coverage report
pnpm test:coverage
pnpm coverage

# View coverage in browser
pnpm coverage:report

# View coverage in terminal
pnpm test:coverage --verbose
```

### Coverage by Component

```powershell
# Domain layer coverage
pnpm test:coverage src/domain

# Application layer coverage
pnpm test:coverage src/application

# Infrastructure layer coverage
pnpm test:coverage src/infrastructure

# Interfaces layer coverage
pnpm test:coverage src/interfaces
```

### Coverage Reports Location

```
coverage/
├── index.html              # Main coverage report
├── lcov.info               # LCOV format (for CI/CD)
├── coverage-final.json     # JSON format
└── lcov-report/
    ├── index.html
    ├── domain/
    ├── application/
    ├── infrastructure/
    └── interfaces/
```

### View Coverage Report

```powershell
# Open in default browser (Windows)
start coverage/index.html

# Or use the npm script
pnpm coverage:report
```

### Coverage Targets

| Layer | Current | Target |
|-------|---------|--------|
| Domain | 95% | 90%+ |
| Application | 85% | 85%+ |
| Infrastructure | 75% | 75%+ |
| Interfaces | 80% | 80%+ |
| **Overall** | **85%** | **80%+** |

---

## Test by Component

### Complete Component Testing

#### User Management

```powershell
# User entity tests
pnpm test src/domain/entities/user
pnpm test src/application/use-cases/auth
pnpm test src/infrastructure/auth
pnpm test test/integration/auth
pnpm test test/e2e/auth-flow.spec.ts
```

#### Post Management

```powershell
# Post-related tests
pnpm test src/domain/entities/post
pnpm test src/application/use-cases/posts
pnpm test src/infrastructure/persistence/dynamodb/post-repository
pnpm test test/integration/posts
pnpm test test/e2e/post-creation.spec.ts
```

#### Video Platform

```powershell
# Video-related tests
pnpm test src/domain/entities/video
pnpm test src/application/use-cases/videos
pnpm test src/infrastructure/media
pnpm test test/integration/video
pnpm test test/e2e/video-upload.spec.ts
k6 run test/performance/video-upload.test.js
```

#### Feed System

```powershell
# Feed-related tests
pnpm test src/application/services/personalized-feed-service
pnpm test src/application/use-cases/feeds
pnpm test test/integration/feeds
k6 run test/performance/feed-generation.test.js
```

#### Search & Discovery

```powershell
# Search-related tests
pnpm test src/application/use-cases/search
pnpm test src/infrastructure/search
pnpm test test/integration/search
pnpm test test/e2e/search.spec.ts
```

#### Notifications

```powershell
# Notification-related tests
pnpm test src/domain/entities/notification
pnpm test src/application/use-cases/notifications
pnpm test src/infrastructure/messaging
pnpm test test/integration/notifications
pnpm test test/e2e/notifications.spec.ts
```

#### Live Streaming

```powershell
# Live streaming tests
pnpm test src/application/use-cases/livestreams
pnpm test test/integration/livestream
pnpm test test/e2e/livestream.spec.ts
```

#### Billing & Subscriptions

```powershell
# Billing-related tests
pnpm test src/domain/entities/subscription
pnpm test src/application/use-cases/billing
pnpm test src/infrastructure/billing
pnpm test test/integration/billing
pnpm test test/e2e/subscription.spec.ts
```

#### Analytics

```powershell
# Analytics-related tests
pnpm test src/domain/entities/analytics-event
pnpm test src/application/use-cases/analytics
pnpm test src/application/services/analytics-service
pnpm test test/integration/analytics
```

---

## Continuous Testing

### Watch Mode

```powershell
# Watch all tests
pnpm test:watch

# Watch specific directory
pnpm test:watch src/domain

# Watch with coverage
pnpm test:watch --coverage
```

### Pre-commit Testing

Tests run automatically on git commit via Husky:

```powershell
# Tests run automatically when you commit
git commit -m "feat: add new feature"

# This triggers:
# 1. ESLint check
# 2. TypeScript type check
# 3. Unit tests for changed files
# 4. Prettier formatting
```

### CI/CD Testing

Tests run in GitHub Actions on every push/PR:

```yaml
# .github/workflows/test.yml
- Unit Tests (all layers)
- Integration Tests
- E2E Tests (Playwright)
- Performance Tests (k6)
- Coverage Report
- Code Quality Scan
```

---

## Troubleshooting

### Common Issues

#### Test Infrastructure Not Running

```powershell
# Check if Docker services are running
docker ps

# Start test infrastructure
docker-compose -f docker-compose.test.yml up -d

# Check service logs
docker-compose -f docker-compose.test.yml logs localstack
docker-compose -f docker-compose.test.yml logs dynamodb-local
docker-compose -f docker-compose.test.yml logs redis
docker-compose -f docker-compose.test.yml logs opensearch
```

#### Port Conflicts

```powershell
# Check what's using a port (Windows)
netstat -ano | findstr :8000    # DynamoDB
netstat -ano | findstr :6379    # Redis
netstat -ano | findstr :9200    # OpenSearch
netstat -ano | findstr :4566    # LocalStack

# Kill process using port (replace PID)
taskkill /PID <pid> /F
```

#### Jest Module Resolution

```powershell
# Clear Jest cache
pnpm test --clearCache

# Run with verbose logging
pnpm test --verbose

# Run with debugging
$env:NODE_OPTIONS="--inspect-brk"; pnpm test
```

#### Playwright Browser Issues

```powershell
# Reinstall browsers
pnpx playwright install --force

# Install system dependencies
pnpx playwright install-deps
```

#### Memory Issues

```powershell
# Increase Node.js memory
$env:NODE_OPTIONS="--max-old-space-size=4096"
pnpm test

# Run tests in bands (fewer parallel tests)
pnpm test --maxWorkers=2
```

### Debug Mode

```powershell
# Debug specific test
pnpm test --testNamePattern="should create user" --detectOpenHandles

# Run with Node inspector
node --inspect-brk node_modules/.bin/jest --runInBand

# Debug E2E test
pnpm test:e2e:debug test/e2e/auth-flow.spec.ts
```

### Logs and Output

```powershell
# Run tests with full output
pnpm test --verbose --no-coverage

# Save test output to file
pnpm test > test-results.txt 2>&1

# Run with timestamps
pnpm test --verbose | %{ "{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $_ }
```

---

## Test Reports

### Generate Test Report

```powershell
# Generate HTML test report
pnpm test --reporters=default --reporters=jest-html-reporter

# View report
start test-report.html
```

### Coverage Badge

Coverage badge is automatically generated and can be displayed in README:

```markdown
![Coverage](https://img.shields.io/badge/Coverage-85%25-success)
```

### Test Summary

After running tests, you'll see:

```
Test Suites: 100 passed, 100 total
Tests:       272 passed, 272 total
Snapshots:   0 total
Time:        4.989 s
Ran all test suites.

Coverage Summary:
Statements   : 85.32% ( 5234/6142 )
Branches     : 82.14% ( 1872/2279 )
Functions    : 87.45% ( 1456/1665 )
Lines        : 85.67% ( 4987/5821 )
```

---

## Quick Reference

### Essential Commands

```powershell
# Development
pnpm test:watch                    # Watch mode for development
pnpm test:coverage                 # Generate coverage report

# CI/CD
pnpm test                          # All unit & integration tests
pnpm test:e2e                      # E2E tests
pnpm perf:all                      # Performance tests

# Specific Components
pnpm test src/domain               # Domain layer
pnpm test src/application          # Application layer
pnpm test src/infrastructure       # Infrastructure layer
pnpm test src/interfaces           # Interface layer

# Test Types
pnpm test:unit                     # Unit tests only
pnpm test:integration              # Integration tests only
pnpm test:e2e                      # E2E tests only
pnpm perf:feed                     # Feed performance
pnpm perf:video                    # Video performance
```

---

## Summary

This guide covers all testing scenarios for the Social Flow backend:

✅ **272+ Unit Tests** - Business logic, entities, value objects, services  
✅ **Integration Tests** - API, database, cache, external services  
✅ **E2E Tests** - Complete user flows in real browsers  
✅ **Performance Tests** - Load testing with k6  
✅ **85%+ Code Coverage** - Comprehensive test coverage  
✅ **Automated CI/CD** - Tests run on every commit  

For more information, see:
- [Testing Guide](./TESTING_GUIDE.md)
- [Deployment Guide](./DEPLOYMENT.md)
- [Contributing Guide](./CONTRIBUTING.md)
