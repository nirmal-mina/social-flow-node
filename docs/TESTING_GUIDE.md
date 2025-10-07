# Testing & Quality Assurance Guide

## Table of Contents

1. [Overview](#overview)
2. [Test Strategy](#test-strategy)
3. [Test Types](#test-types)
4. [Getting Started](#getting-started)
5. [Running Tests](#running-tests)
6. [Writing Tests](#writing-tests)
7. [Test Coverage](#test-coverage)
8. [Performance Testing](#performance-testing)
9. [E2E Testing](#e2e-testing)
10. [CI/CD Integration](#cicd-integration)
11. [Best Practices](#best-practices)

---

## Overview

Social Flow uses a comprehensive testing strategy to ensure code quality, reliability, and performance. Our test suite includes:

- **Unit Tests**: 80%+ coverage target
- **Integration Tests**: API and database interactions
- **Performance Tests**: Load testing with k6
- **E2E Tests**: User flow testing with Playwright

### Testing Tools

- **Jest**: Unit and integration testing framework
- **Playwright**: E2E browser testing
- **k6**: Load and performance testing
- **Supertest**: HTTP API testing
- **Docker Compose**: Local test environment
- **LocalStack**: AWS services mocking

---

## Test Strategy

### Test Pyramid

```
       /\
      /  \    E2E Tests (10%)
     /____\   - User flows
    /      \  - Critical paths
   /        \
  /__________\ Integration Tests (20%)
 /            \ - API endpoints
/              \ - Database operations
\______________/ Unit Tests (70%)
                 - Business logic
                 - Services
                 - Utilities
```

### Coverage Goals

| Layer | Target Coverage | Priority |
|-------|----------------|----------|
| Domain Services | 90%+ | Critical |
| Application Use Cases | 85%+ | High |
| Infrastructure | 75%+ | Medium |
| Interfaces (API) | 80%+ | High |
| Utilities | 90%+ | High |

---

## Test Types

### 1. Unit Tests

**Purpose**: Test individual functions, methods, and classes in isolation.

**Location**: `test/unit/**/*.test.ts`

**Example**:
```typescript
describe('PostService', () => {
  it('should create a post successfully', async () => {
    // Arrange
    const postData = { content: 'Test post' };
    
    // Act
    const post = await postService.createPost(postData);
    
    // Assert
    expect(post.content).toBe('Test post');
  });
});
```

### 2. Integration Tests

**Purpose**: Test interactions between components, databases, and external services.

**Location**: `test/integration/**/*.test.ts`

**Example**:
```typescript
describe('GraphQL API', () => {
  it('should create and retrieve a post', async () => {
    const response = await request(app)
      .post('/graphql')
      .send({ query: CREATE_POST_MUTATION });
    
    expect(response.status).toBe(200);
    expect(response.body.data.createPost).toBeDefined();
  });
});
```

### 3. Performance Tests

**Purpose**: Measure system performance under load.

**Location**: `test/performance/**/*.test.js`

**Tool**: k6

**Example**:
```javascript
export default function() {
  const response = http.get('http://localhost:4000/graphql');
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500
  });
}
```

### 4. E2E Tests

**Purpose**: Test complete user flows in a real browser.

**Location**: `test/e2e/**/*.spec.ts`

**Tool**: Playwright

**Example**:
```typescript
test('user can create and view a post', async ({ page }) => {
  await page.goto('/feed');
  await page.fill('[data-testid="post-input"]', 'Test post');
  await page.click('[data-testid="submit-button"]');
  await expect(page.locator('text=Test post')).toBeVisible();
});
```

---

## Getting Started

### Prerequisites

```bash
# Install dependencies
pnpm install

# Install Playwright browsers
pnpx playwright install

# Install k6 (load testing)
# Windows (using Chocolatey):
choco install k6

# macOS:
brew install k6

# Linux:
sudo apt-get install k6
```

### Setup Test Environment

```bash
# Start test services (DynamoDB, Redis, OpenSearch, ClickHouse)
docker-compose -f docker-compose.test.yml up -d

# Create test environment file
cp .env.example .env.test

# Run database migrations for test
pnpm db:migrate:test

# Seed test data
pnpm db:seed:test
```

---

## Running Tests

### All Tests

```bash
# Run all tests
pnpm test

# Run with coverage
pnpm test:coverage
```

### Unit Tests Only

```bash
# Run all unit tests
pnpm test:unit

# Run specific test file
pnpm test:unit -- post-service.test.ts

# Watch mode
pnpm test:unit -- --watch
```

### Integration Tests

```bash
# Run all integration tests
pnpm test:integration

# Run API integration tests
pnpm test:integration -- api
```

### Performance Tests

```bash
# Feed generation performance
k6 run test/performance/feed-generation.test.js

# Video upload throughput
k6 run test/performance/video-upload.test.js

# With custom options
k6 run --vus 100 --duration 5m test/performance/feed-generation.test.js
```

### E2E Tests

```bash
# Run all E2E tests
pnpm test:e2e

# Run in headed mode (see browser)
pnpm test:e2e -- --headed

# Run specific browser
pnpm test:e2e -- --project=chromium

# Run specific test file
pnpm test:e2e -- user-flows.spec.ts

# Debug mode
pnpm test:e2e -- --debug
```

### Continuous Testing

```bash
# Watch mode for unit tests
pnpm test:watch

# Run tests on file change
pnpm test -- --watch
```

---

## Writing Tests

### Unit Test Template

```typescript
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { YourService } from '../path/to/service';

describe('YourService', () => {
  let service: YourService;
  let mockDependency: jest.Mocked<DependencyType>;

  beforeEach(() => {
    mockDependency = {
      method: jest.fn(),
    } as any;

    service = new YourService(mockDependency);
  });

  describe('methodName', () => {
    it('should do something successfully', async () => {
      // Arrange
      mockDependency.method.mockResolvedValue({ success: true });

      // Act
      const result = await service.methodName(params);

      // Assert
      expect(result).toBeDefined();
      expect(mockDependency.method).toHaveBeenCalledWith(params);
    });

    it('should handle errors correctly', async () => {
      // Arrange
      mockDependency.method.mockRejectedValue(new Error('Test error'));

      // Act & Assert
      await expect(service.methodName(params)).rejects.toThrow('Test error');
    });
  });
});
```

### Integration Test Template

```typescript
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../app';

describe('API Integration Tests', () => {
  let app: Express;
  let authToken: string;

  beforeAll(async () => {
    app = await createApp();
    // Setup test data
    authToken = await getTestAuthToken();
  });

  afterAll(async () => {
    // Cleanup
    await cleanupTestData();
  });

  it('should perform end-to-end flow', async () => {
    const response = await request(app)
      .post('/graphql')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ query: YOUR_QUERY });

    expect(response.status).toBe(200);
    expect(response.body.data).toBeDefined();
  });
});
```

### E2E Test Template

```typescript
import { test, expect } from '@playwright/test';

test.describe('Feature Name', () => {
  test('should complete user flow', async ({ page }) => {
    // Navigate
    await page.goto('/path');

    // Interact
    await page.fill('[data-testid="input"]', 'value');
    await page.click('[data-testid="button"]');

    // Assert
    await expect(page.locator('[data-testid="result"]')).toBeVisible();
    await expect(page).toHaveURL('/expected-path');
  });
});
```

---

## Test Coverage

### Viewing Coverage

```bash
# Generate coverage report
pnpm test:coverage

# Open HTML report
open coverage/index.html  # macOS
start coverage/index.html # Windows
```

### Coverage Configuration

`jest.config.ts`:
```typescript
coverageThresholds: {
  global: {
    branches: 80,
    functions: 80,
    lines: 80,
    statements: 80
  }
}
```

### Coverage Best Practices

1. **Focus on Critical Paths**: Ensure business logic has 90%+ coverage
2. **Don't Chase 100%**: Some code (logging, simple getters) doesn't need tests
3. **Test Behavior, Not Implementation**: Test what code does, not how it does it
4. **Use Coverage as a Guide**: Low coverage indicates untested code, not bad code

---

## Performance Testing

### K6 Test Structure

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 50 },  // Ramp up
    { duration: '5m', target: 50 },  // Stay at 50 users
    { duration: '2m', target: 100 }, // Ramp up
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% < 2s
    http_req_failed: ['rate<0.01'],    // Error rate < 1%
  },
};

export default function() {
  const response = http.post(
    'http://localhost:4000/graphql',
    JSON.stringify({ query: FEED_QUERY }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(response, {
    'status is 200': (r) => r.status === 200,
    'has data': (r) => JSON.parse(r.body).data !== null,
  });

  sleep(1);
}
```

### Performance Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Feed Load Time | < 1.5s (p95) | k6 http_req_duration |
| Search Response | < 500ms (p95) | k6 http_req_duration |
| Video Upload | < 5s (p95) | k6 custom metric |
| API Error Rate | < 1% | k6 http_req_failed |
| Concurrent Users | 1000+ | k6 VUs |

### Running Load Tests

```bash
# Light load
k6 run --vus 10 --duration 2m test/performance/feed-generation.test.js

# Medium load
k6 run --vus 50 --duration 5m test/performance/feed-generation.test.js

# Heavy load (stress test)
k6 run --vus 200 --duration 10m test/performance/feed-generation.test.js

# Spike test
k6 run --vus 500 --duration 1m test/performance/feed-generation.test.js
```

---

## E2E Testing

### Playwright Configuration

`playwright.config.ts`:
```typescript
export default defineConfig({
  testDir: './test/e2e',
  timeout: 30 * 1000,
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
```

### Test Selectors

Use `data-testid` attributes for stable selectors:

```html
<button data-testid="create-post-button">Create Post</button>
```

```typescript
await page.click('[data-testid="create-post-button"]');
```

### Common Patterns

**Authentication**:
```typescript
async function login(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.fill('[data-testid="username-input"]', username);
  await page.fill('[data-testid="password-input"]', password);
  await page.click('[data-testid="login-button"]');
  await page.waitForURL('/feed');
}
```

**Waiting for Network**:
```typescript
await page.waitForResponse(resp => 
  resp.url().includes('/graphql') && resp.status() === 200
);
```

**Assertions**:
```typescript
// Visibility
await expect(page.locator('[data-testid="post"]')).toBeVisible();

// Text content
await expect(page.locator('h1')).toContainText('Welcome');

// URL
await expect(page).toHaveURL('/expected-path');

// Count
await expect(page.locator('[data-testid="post-card"]')).toHaveCount(10);
```

---

## CI/CD Integration

### GitHub Actions Example

`.github/workflows/test.yml`:
```yaml
name: Tests

on: [push, pull_request]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'pnpm'
      
      - name: Install dependencies
        run: pnpm install
      
      - name: Run unit tests
        run: pnpm test:unit --coverage
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info

  integration-tests:
    runs-on: ubuntu-latest
    services:
      localstack:
        image: localstack/localstack
        ports:
          - 4566:4566
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
    
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'pnpm'
      
      - name: Install dependencies
        run: pnpm install
      
      - name: Run integration tests
        run: pnpm test:integration

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'pnpm'
      
      - name: Install dependencies
        run: pnpm install
      
      - name: Install Playwright
        run: pnpx playwright install --with-deps
      
      - name: Run E2E tests
        run: pnpm test:e2e
      
      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: playwright-report
          path: playwright-report/

  performance-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: grafana/setup-k6-action@v1
      
      - name: Run performance tests
        run: k6 run test/performance/feed-generation.test.js
```

---

## Best Practices

### General Testing

1. **Follow AAA Pattern**:
   - **Arrange**: Set up test data and mocks
   - **Act**: Execute the code under test
   - **Assert**: Verify the results

2. **Test One Thing**: Each test should verify one behavior

3. **Use Descriptive Names**: 
   ```typescript
   ✅ it('should return 404 when post not found')
   ❌ it('test post service')
   ```

4. **Avoid Test Interdependence**: Tests should run independently

5. **Mock External Dependencies**: Don't call real APIs in unit tests

### Unit Testing

1. **Mock Repositories and Services**:
   ```typescript
   const mockRepo = {
     findById: jest.fn().mockResolvedValue(mockData)
   };
   ```

2. **Test Edge Cases**:
   - Empty inputs
   - Null/undefined values
   - Boundary conditions
   - Error scenarios

3. **Use Test Helpers**:
   ```typescript
   import { createTestUser, createTestPost } from '../utils/test-helpers';
   ```

### Integration Testing

1. **Use Test Database**: Never test against production

2. **Clean Up After Tests**:
   ```typescript
   afterEach(async () => {
     await cleanupTestData();
   });
   ```

3. **Test Realistic Scenarios**: Use data that mirrors production

### E2E Testing

1. **Use Data Attributes**: `data-testid` for stable selectors

2. **Wait for Elements**:
   ```typescript
   await page.waitForSelector('[data-testid="result"]');
   ```

3. **Test Critical Paths First**: Focus on main user flows

4. **Keep Tests Independent**: Use unique test data per test

### Performance Testing

1. **Set Realistic Thresholds**:
   ```javascript
   thresholds: {
     http_req_duration: ['p(95)<2000'], // Based on SLA
   }
   ```

2. **Ramp Up Gradually**: Don't spike to max load immediately

3. **Monitor System Resources**: CPU, memory, network

4. **Test Different Scenarios**: Read, write, mixed workloads

---

## Troubleshooting

### Common Issues

**Jest: Module not found**
```bash
# Clear Jest cache
pnpm test -- --clearCache
```

**Playwright: Browser not installed**
```bash
pnpx playwright install chromium
```

**k6: Connection refused**
```bash
# Ensure server is running
pnpm dev:api

# Check server URL in test
BASE_URL=http://localhost:4000 k6 run test.js
```

**Docker: Services not starting**
```bash
# Check logs
docker-compose -f docker-compose.test.yml logs

# Restart services
docker-compose -f docker-compose.test.yml down
docker-compose -f docker-compose.test.yml up -d
```

---

## Testing Metrics Dashboard

Monitor test health with these metrics:

- **Test Coverage**: 80%+ (current target)
- **Test Execution Time**: < 5 minutes for unit tests
- **Flaky Test Rate**: < 1%
- **Test Success Rate**: > 99%
- **Performance Regression**: Track p95 latency trends

---

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Playwright Documentation](https://playwright.dev/)
- [k6 Documentation](https://k6.io/docs/)
- [Testing Best Practices](https://testingjavascript.com/)
- [Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)

---

**Last Updated**: October 2025  
**Maintained By**: Engineering Team  
**Review Cycle**: Quarterly
