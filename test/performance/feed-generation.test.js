// k6 Performance Test for Feed Generation
// Run with: k6 run test/performance/feed-generation.test.js

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const feedLatency = new Trend('feed_latency');
const feedThroughput = new Rate('feed_throughput');

// Test configuration
export const options = {
  stages: [
    { duration: '2m', target: 50 }, // Ramp up to 50 users
    { duration: '5m', target: 50 }, // Stay at 50 users for 5 minutes
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 200 }, // Spike to 200 users
    { duration: '3m', target: 200 }, // Hold spike
    { duration: '2m', target: 0 }, // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000', 'p(99)<3000'], // 95% < 2s, 99% < 3s
    http_req_failed: ['rate<0.01'], // Error rate < 1%
    errors: ['rate<0.05'], // Custom error rate < 5%
    feed_latency: ['p(95)<1500', 'p(99)<2500'], // Feed-specific latency
  },
};

// Test data
const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';
let authToken = '';

export function setup() {
  // Setup: Create test user and get auth token
  const loginRes = http.post(`${BASE_URL}/graphql`, JSON.stringify({
    query: `
      mutation {
        login(input: {
          username: "loadtest"
          password: "LoadTest123!"
        }) {
          token
        }
      }
    `,
  }), {
    headers: { 'Content-Type': 'application/json' },
  });

  const data = JSON.parse(loginRes.body);
  return { authToken: data.data.login.token };
}

export default function (data) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.authToken}`,
  };

  // Test 1: Get personalized feed
  const feedStart = Date.now();
  const feedRes = http.post(
    `${BASE_URL}/graphql`,
    JSON.stringify({
      query: `
        query {
          feed(first: 20) {
            edges {
              node {
                id
                content
                author {
                  id
                  username
                  displayName
                }
                likesCount
                commentsCount
                sharesCount
                createdAt
              }
              cursor
            }
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      `,
    }),
    { headers }
  );
  const feedDuration = Date.now() - feedStart;

  check(feedRes, {
    'feed query successful': (r) => r.status === 200,
    'feed has data': (r) => {
      const body = JSON.parse(r.body);
      return body.data && body.data.feed && body.data.feed.edges.length > 0;
    },
    'feed latency < 2s': () => feedDuration < 2000,
  });

  feedLatency.add(feedDuration);
  errorRate.add(feedRes.status !== 200);

  sleep(1);

  // Test 2: Get trending posts
  const trendingRes = http.post(
    `${BASE_URL}/graphql`,
    JSON.stringify({
      query: `
        query {
          trending(first: 10, timeWindow: DAY) {
            edges {
              node {
                id
                content
                author {
                  username
                }
                likesCount
                commentsCount
                engagementScore
              }
            }
          }
        }
      `,
    }),
    { headers }
  );

  check(trendingRes, {
    'trending query successful': (r) => r.status === 200,
    'trending has data': (r) => {
      const body = JSON.parse(r.body);
      return (
        body.data &&
        body.data.trending &&
        body.data.trending.edges.length > 0
      );
    },
  });

  errorRate.add(trendingRes.status !== 200);

  sleep(2);

  // Test 3: Search posts
  const searchRes = http.post(
    `${BASE_URL}/graphql`,
    JSON.stringify({
      query: `
        query {
          search(
            query: "technology"
            type: POST
            first: 10
          ) {
            edges {
              node {
                ... on Post {
                  id
                  content
                  author {
                    username
                  }
                }
              }
            }
          }
        }
      `,
    }),
    { headers }
  );

  check(searchRes, {
    'search query successful': (r) => r.status === 200,
  });

  errorRate.add(searchRes.status !== 200);

  sleep(1);

  // Test 4: Get user notifications
  const notificationsRes = http.post(
    `${BASE_URL}/graphql`,
    JSON.stringify({
      query: `
        query {
          notifications(first: 20, unreadOnly: false) {
            edges {
              node {
                id
                type
                title
                message
                read
                createdAt
              }
            }
          }
        }
      `,
    }),
    { headers }
  );

  check(notificationsRes, {
    'notifications query successful': (r) => r.status === 200,
  });

  errorRate.add(notificationsRes.status !== 200);

  sleep(2);
}

export function teardown(data) {
  // Cleanup if needed
  console.log('Load test completed');
}
