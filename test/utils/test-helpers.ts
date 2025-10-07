/**
 * Test Utilities and Helpers
 */

import { User } from '../../src/domain/entities/user.js';
import { Post } from '../../src/domain/entities/post.js';
import { Comment } from '../../src/domain/entities/comment.js';
import { PostType } from '../../src/domain/value-objects/post-type.js';
import { PostVisibility } from '../../src/domain/value-objects/post-visibility.js';

/**
 * Generate a unique ID for testing
 */
export function generateTestId(prefix: string = 'test'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

/**
 * Create a test user with default values
 */
export function createTestUser(overrides?: Partial<User>): User {
  return new User({
    id: generateTestId('user'),
    username: `testuser_${Date.now()}`,
    email: `test_${Date.now()}@example.com`,
    displayName: 'Test User',
    bio: 'Test bio',
    followerCount: 0,
    followingCount: 0,
    postCount: 0,
    verified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

/**
 * Create a test post with default values
 */
export function createTestPost(overrides?: Partial<Post>): Post {
  return new Post({
    id: generateTestId('post'),
    authorId: generateTestId('user'),
    content: 'Test post content',
    type: PostType.TEXT,
    visibility: PostVisibility.PUBLIC,
    hashtags: [],
    mentions: [],
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    viewsCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

/**
 * Create a test comment with default values
 */
export function createTestComment(overrides?: Partial<Comment>): Comment {
  return new Comment({
    id: generateTestId('comment'),
    postId: generateTestId('post'),
    authorId: generateTestId('user'),
    content: 'Test comment content',
    likesCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

/**
 * Create multiple test users
 */
export function createTestUsers(count: number): User[] {
  return Array.from({ length: count }, (_, i) =>
    createTestUser({
      username: `testuser_${i}`,
      email: `testuser${i}@example.com`,
      displayName: `Test User ${i}`,
    })
  );
}

/**
 * Create multiple test posts
 */
export function createTestPosts(count: number, authorId?: string): Post[] {
  return Array.from({ length: count }, (_, i) =>
    createTestPost({
      authorId: authorId || generateTestId('user'),
      content: `Test post ${i} #testing`,
      hashtags: ['testing'],
    })
  );
}

/**
 * Wait for a condition to be true
 */
export async function waitForCondition(
  condition: () => boolean | Promise<boolean>,
  timeout: number = 5000,
  interval: number = 100
): Promise<void> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return;
    }
    await sleep(interval);
  }

  throw new Error('Condition not met within timeout');
}

/**
 * Sleep utility
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mock a successful response
 */
export function mockSuccessResponse<T>(data: T) {
  return {
    status: 200,
    data,
    error: null,
  };
}

/**
 * Mock an error response
 */
export function mockErrorResponse(message: string, code: string = 'ERROR') {
  return {
    status: 400,
    data: null,
    error: {
      code,
      message,
    },
  };
}

/**
 * Create a mock repository
 */
export function createMockRepository<T>() {
  return {
    create: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findAll: jest.fn(),
  };
}

/**
 * Assert that an error is thrown
 */
export async function assertThrowsAsync(
  fn: () => Promise<any>,
  errorMessage?: string
): Promise<void> {
  let error: Error | null = null;

  try {
    await fn();
  } catch (e) {
    error = e as Error;
  }

  if (!error) {
    throw new Error('Expected function to throw an error, but it did not');
  }

  if (errorMessage && !error.message.includes(errorMessage)) {
    throw new Error(
      `Expected error message to include "${errorMessage}", but got "${error.message}"`
    );
  }
}

/**
 * Generate random text content
 */
export function generateRandomText(length: number = 100): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate random hashtags
 */
export function generateRandomHashtags(count: number = 3): string[] {
  const hashtags = [
    'testing',
    'development',
    'coding',
    'programming',
    'software',
    'tech',
    'innovation',
    'startup',
    'javascript',
    'typescript',
  ];

  return Array.from(
    { length: count },
    () => hashtags[Math.floor(Math.random() * hashtags.length)]
  );
}

/**
 * Clean up test data
 */
export async function cleanupTestData(
  repositories: Array<{ deleteAll?: () => Promise<void> }>
): Promise<void> {
  for (const repo of repositories) {
    if (repo.deleteAll) {
      await repo.deleteAll();
    }
  }
}

/**
 * Create a test JWT token
 */
export function createTestToken(
  userId: string,
  expiresIn: string = '1h'
): string {
  // Simplified JWT for testing - in real tests, use jsonwebtoken
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).toString('base64');
  const signature = 'test-signature';

  return `${header}.${payload}.${signature}`;
}

/**
 * Parse GraphQL errors
 */
export function parseGraphQLErrors(response: any): string[] {
  if (!response.errors) {
    return [];
  }

  return response.errors.map((error: any) => error.message);
}

/**
 * Assert GraphQL response has no errors
 */
export function assertNoGraphQLErrors(response: any): void {
  const errors = parseGraphQLErrors(response);
  if (errors.length > 0) {
    throw new Error(`GraphQL errors: ${errors.join(', ')}`);
  }
}

/**
 * Measure execution time
 */
export async function measureExecutionTime<T>(
  fn: () => Promise<T>
): Promise<{ result: T; duration: number }> {
  const start = performance.now();
  const result = await fn();
  const duration = performance.now() - start;

  return { result, duration };
}

/**
 * Create a spy on console methods
 */
export function spyOnConsole() {
  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;

  const logs: string[] = [];
  const errors: string[] = [];
  const warns: string[] = [];

  console.log = (...args: any[]) => logs.push(args.join(' '));
  console.error = (...args: any[]) => errors.push(args.join(' '));
  console.warn = (...args: any[]) => warns.push(args.join(' '));

  return {
    logs,
    errors,
    warns,
    restore: () => {
      console.log = originalLog;
      console.error = originalError;
      console.warn = originalWarn;
    },
  };
}
