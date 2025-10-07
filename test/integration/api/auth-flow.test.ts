/**
 * Integration Tests: Authentication Flow
 * End-to-end authentication scenarios with AWS services
 * Tests Cognito, DynamoDB, Redis integrations
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import Redis from 'ioredis';
import { AuthService } from '@application/services/auth-service.js';
import { DynamoDBSessionRepository } from '@infrastructure/persistence/dynamodb-session-repository.js';
import { RedisCacheService } from '@infrastructure/cache/redis-cache.js';
import { config } from '@config/index.js';

describe('Authentication Flow Integration Tests', () => {
  let authService: AuthService;
  let dynamoClient: DynamoDBDocumentClient;
  let redisClient: Redis;
  let sessionRepo: DynamoDBSessionRepository;
  let cache: RedisCacheService;

  const testUserId = `test_user_${Date.now()}`;
  const testEmail = `test_${Date.now()}@example.com`;
  const testPassword = 'TestPassword123!';

  beforeAll(async () => {
    // Initialize AWS clients for integration testing
    // In CI/CD, this would use LocalStack or test environment
    const baseClient = new DynamoDBClient({
      region: config.region,
      endpoint: process.env.DYNAMODB_ENDPOINT || undefined, // LocalStack endpoint
    });

    dynamoClient = DynamoDBDocumentClient.from(baseClient);

    redisClient = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      db: 15, // Use separate DB for tests
    });

    sessionRepo = new DynamoDBSessionRepository(dynamoClient);
    cache = new RedisCacheService(redisClient);
    authService = new AuthService(sessionRepo);
    
    // Inject cache
    (authService as any).cache = cache;
  });

  afterAll(async () => {
    // Cleanup test data
    await redisClient.flushdb();
    await redisClient.quit();
  });

  beforeEach(async () => {
    // Clear test-specific cache keys
    const keys = await redisClient.keys('test:*');
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  });

  describe('Complete Sign-Up Flow', () => {
    it('should successfully register new user end-to-end', async () => {
      // Step 1: Sign up
      const signUpResult = await authService.signUp({
        email: testEmail,
        password: testPassword,
        handle: `testuser_${Date.now()}`,
        displayName: 'Test User',
      });

      expect(signUpResult.userId).toBeDefined();
      expect(signUpResult.confirmationRequired).toBe(true);

      // In real scenario, user would receive email with code
      // For testing, we'd mock or use test Cognito pool
    });

    it('should enforce unique email constraint', async () => {
      const email = `duplicate_${Date.now()}@example.com`;

      await authService.signUp({
        email,
        password: testPassword,
        handle: `user1_${Date.now()}`,
        displayName: 'User 1',
      });

      // Attempt to register again with same email
      await expect(
        authService.signUp({
          email,
          password: 'DifferentPassword123!',
          handle: `user2_${Date.now()}`,
          displayName: 'User 2',
        })
      ).rejects.toThrow();
    });

    it('should enforce password strength requirements', async () => {
      await expect(
        authService.signUp({
          email: `weak_${Date.now()}@example.com`,
          password: 'weak',
          handle: `weakuser_${Date.now()}`,
          displayName: 'Weak User',
        })
      ).rejects.toThrow(/password/i);
    });

    it('should validate email format', async () => {
      await expect(
        authService.signUp({
          email: 'invalid-email',
          password: testPassword,
          handle: `testuser_${Date.now()}`,
          displayName: 'Test User',
        })
      ).rejects.toThrow(/email/i);
    });
  });

  describe('Complete Sign-In Flow with Session Tracking', () => {
    const userEmail = `signin_test_${Date.now()}@example.com`;
    const userPassword = 'SignInTest123!';
    let userId: string;

    beforeAll(async () => {
      // Setup: Register user for sign-in tests
      const signUpResult = await authService.signUp({
        email: userEmail,
        password: userPassword,
        handle: `signinuser_${Date.now()}`,
        displayName: 'Sign In Test User',
      });
      userId = signUpResult.userId;

      // In real scenario, confirm user via code
      // For integration test, assume confirmed
    });

    it('should successfully sign in and create session in DynamoDB', async () => {
      const deviceInfo = {
        userAgent: 'Mozilla/5.0 (Test Browser)',
        ip: '203.0.113.1',
        platform: 'web' as const,
      };

      const result = await authService.signIn(
        { email: userEmail, password: userPassword },
        deviceInfo
      );

      expect(result.tokens).toBeDefined();
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
      expect(result.session).toBeDefined();
      expect(result.session.userId).toBe(userId);

      // Verify session persisted in DynamoDB
      const sessions = await dynamoClient.send(
        new QueryCommand({
          TableName: config.dynamodb.tableMain,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
            ':sk': 'SESSION#',
          },
        })
      );

      expect(sessions.Items).toBeDefined();
      expect(sessions.Items!.length).toBeGreaterThan(0);
      
      const session = sessions.Items![0];
      expect(session.status).toBe('ACTIVE');
      expect(session.device.ip).toBe(deviceInfo.ip);
    });

    it('should cache user sessions in Redis', async () => {
      const deviceInfo = {
        userAgent: 'Test Browser',
        ip: '192.168.1.1',
        platform: 'web' as const,
      };

      const result = await authService.signIn(
        { email: userEmail, password: userPassword },
        deviceInfo
      );

      // Check Redis cache
      const cacheKey = `session:${result.session.id}`;
      const cachedSession = await redisClient.get(cacheKey);

      expect(cachedSession).toBeDefined();
      const parsed = JSON.parse(cachedSession!);
      expect(parsed.userId).toBe(userId);
    });

    it('should reject sign-in with incorrect password', async () => {
      await expect(
        authService.signIn(
          { email: userEmail, password: 'WrongPassword123!' },
          { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
        )
      ).rejects.toThrow();
    });

    it('should reject sign-in with non-existent email', async () => {
      await expect(
        authService.signIn(
          { email: `nonexistent_${Date.now()}@example.com`, password: testPassword },
          { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
        )
      ).rejects.toThrow();
    });

    it('should handle concurrent sign-ins from different devices', async () => {
      const devices = [
        { userAgent: 'Chrome/Desktop', ip: '203.0.113.10', platform: 'web' as const },
        { userAgent: 'Safari/iPhone', ip: '203.0.113.20', platform: 'mobile' as const },
        { userAgent: 'Firefox/Tablet', ip: '203.0.113.30', platform: 'tablet' as const },
      ];

      const signIns = devices.map(device =>
        authService.signIn({ email: userEmail, password: userPassword }, device)
      );

      const results = await Promise.all(signIns);

      expect(results).toHaveLength(3);
      results.forEach(result => {
        expect(result.tokens).toBeDefined();
        expect(result.session).toBeDefined();
      });

      // Verify all sessions exist in DynamoDB
      const sessions = await dynamoClient.send(
        new QueryCommand({
          TableName: config.dynamodb.tableMain,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
            ':sk': 'SESSION#',
          },
        })
      );

      expect(sessions.Items!.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Token Refresh Flow with Redis Revocation', () => {
    let tokens: any;
    let sessionId: string;

    beforeEach(async () => {
      // Setup: Sign in to get initial tokens
      const result = await authService.signIn(
        { email: `refresh_${Date.now()}@example.com`, password: testPassword },
        { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
      );
      tokens = result.tokens;
      sessionId = result.session.id;
    });

    it('should successfully refresh access token and rotate refresh token', async () => {
      const newTokens = await authService.refreshAccessToken(tokens.refreshToken);

      expect(newTokens.accessToken).toBeDefined();
      expect(newTokens.accessToken).not.toBe(tokens.accessToken);
      expect(newTokens.refreshToken).toBeDefined();
      expect(newTokens.refreshToken).not.toBe(tokens.refreshToken);

      // Verify old refresh token is revoked in Redis
      const oldTokenJti = JSON.parse(
        Buffer.from(tokens.refreshToken.split('.')[1], 'base64').toString()
      ).jti;

      const isRevoked = await redisClient.exists(`jwt:revoked:${oldTokenJti}`);
      expect(isRevoked).toBe(1);
    });

    it('should reject reuse of old refresh token', async () => {
      // First refresh
      await authService.refreshAccessToken(tokens.refreshToken);

      // Attempt to reuse old refresh token
      await expect(
        authService.refreshAccessToken(tokens.refreshToken)
      ).rejects.toThrow(/invalid|revoked/i);
    });

    it('should update last activity timestamp in DynamoDB', async () => {
      const beforeRefresh = Date.now();
      await new Promise(resolve => setTimeout(resolve, 100)); // Small delay

      await authService.refreshAccessToken(tokens.refreshToken);

      const session = await dynamoClient.send(
        new QueryCommand({
          TableName: config.dynamodb.tableMain,
          KeyConditionExpression: 'PK = :pk AND SK = :sk',
          ExpressionAttributeValues: {
            ':pk': `SESSION#${sessionId}`,
            ':sk': 'METADATA',
          },
        })
      );

      const lastActivity = new Date(session.Items![0].lastActivityAt).getTime();
      expect(lastActivity).toBeGreaterThan(beforeRefresh);
    });
  });

  describe('Session Revocation with Multi-Layer Cleanup', () => {
    let tokens: any;
    let sessionId: string;
    const userEmail = `revoke_${Date.now()}@example.com`;

    beforeEach(async () => {
      const result = await authService.signIn(
        { email: userEmail, password: testPassword },
        { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
      );
      tokens = result.tokens;
      sessionId = result.session.id;
    });

    it('should revoke session in DynamoDB and blacklist tokens in Redis', async () => {
      await authService.signOut(sessionId);

      // Verify session status in DynamoDB
      const session = await dynamoClient.send(
        new QueryCommand({
          TableName: config.dynamodb.tableMain,
          KeyConditionExpression: 'PK = :pk AND SK = :sk',
          ExpressionAttributeValues: {
            ':pk': `SESSION#${sessionId}`,
            ':sk': 'METADATA',
          },
        })
      );

      expect(session.Items![0].status).toBe('REVOKED');

      // Verify tokens are blacklisted in Redis
      const accessTokenJti = JSON.parse(
        Buffer.from(tokens.accessToken.split('.')[1], 'base64').toString()
      ).jti;

      const isBlacklisted = await redisClient.exists(`jwt:revoked:${accessTokenJti}`);
      expect(isBlacklisted).toBe(1);
    });

    it('should reject requests with revoked session tokens', async () => {
      await authService.signOut(sessionId);

      await expect(
        authService.validateAccessToken(tokens.accessToken)
      ).rejects.toThrow(/unauthorized|revoked|session/i);
    });

    it('should clear session cache in Redis', async () => {
      const cacheKey = `session:${sessionId}`;
      
      // Verify session is cached
      const cachedBefore = await redisClient.exists(cacheKey);
      expect(cachedBefore).toBe(1);

      await authService.signOut(sessionId);

      // Verify cache is cleared
      const cachedAfter = await redisClient.exists(cacheKey);
      expect(cachedAfter).toBe(0);
    });
  });

  describe('Rate Limiting Integration with Redis', () => {
    const testEmail = `ratelimit_${Date.now()}@example.com`;

    it('should enforce failed login rate limit stored in Redis', async () => {
      const attemptLogin = () =>
        authService.signIn(
          { email: testEmail, password: 'WrongPassword!' },
          { userAgent: 'Test', ip: '192.168.1.100', platform: 'web' }
        ).catch(() => {});

      // Make 5 failed attempts
      for (let i = 0; i < 5; i++) {
        await attemptLogin();
      }

      // Verify rate limit key exists in Redis
      const rateLimitKey = `rate_limit:auth:${testEmail}`;
      const attempts = await redisClient.get(rateLimitKey);
      expect(parseInt(attempts!)).toBeGreaterThanOrEqual(5);

      // 6th attempt should be blocked
      await expect(attemptLogin()).rejects.toThrow(/rate limit/i);
    });

    it('should reset rate limit after TTL expires', async () => {
      const email = `reset_ratelimit_${Date.now()}@example.com`;
      const rateLimitKey = `rate_limit:auth:${email}`;

      // Set rate limit with short TTL (2 seconds)
      await redisClient.set(rateLimitKey, '5', 'EX', 2);

      // Verify blocked immediately
      const initialAttempts = await redisClient.get(rateLimitKey);
      expect(initialAttempts).toBe('5');

      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 2100));

      // Verify rate limit cleared
      const afterExpiry = await redisClient.get(rateLimitKey);
      expect(afterExpiry).toBeNull();
    });
  });

  describe('Password Reset Flow with Cognito and Cache', () => {
    const userEmail = `pwdreset_${Date.now()}@example.com`;

    beforeAll(async () => {
      // Register user for password reset tests
      await authService.signUp({
        email: userEmail,
        password: testPassword,
        handle: `pwdresetuser_${Date.now()}`,
        displayName: 'Password Reset User',
      });
    });

    it('should initiate password reset and store pending reset in Redis', async () => {
      await authService.forgotPassword(userEmail, '203.0.113.50');

      // Verify rate limit applied
      const rateLimitKey = `pwd-reset:email:${userEmail}`;
      const attempts = await redisClient.get(rateLimitKey);
      expect(attempts).toBeDefined();
    });

    it('should enforce rate limit on password reset requests', async () => {
      const email = `pwdreset_limited_${Date.now()}@example.com`;
      const ip = '198.51.100.100';

      // Make 3 requests (limit)
      for (let i = 0; i < 3; i++) {
        await authService.forgotPassword(email, ip);
      }

      // 4th request should be blocked
      await expect(
        authService.forgotPassword(email, ip)
      ).rejects.toThrow(/rate limit/i);
    });
  });

  describe('Cross-Device Session Management', () => {
    const userEmail = `multidevice_${Date.now()}@example.com`;
    let userId: string;

    beforeAll(async () => {
      const signUpResult = await authService.signUp({
        email: userEmail,
        password: testPassword,
        handle: `multidevuser_${Date.now()}`,
        displayName: 'Multi Device User',
      });
      userId = signUpResult.userId;
    });

    it('should allow multiple active sessions per user', async () => {
      const devices = [
        { userAgent: 'Chrome/Desktop', ip: '203.0.113.1', platform: 'web' as const },
        { userAgent: 'Safari/iPhone', ip: '203.0.113.2', platform: 'mobile' as const },
        { userAgent: 'Firefox/Desktop', ip: '203.0.113.3', platform: 'web' as const },
      ];

      for (const device of devices) {
        await authService.signIn(
          { email: userEmail, password: testPassword },
          device
        );
      }

      // Verify all sessions in DynamoDB
      const sessions = await dynamoClient.send(
        new QueryCommand({
          TableName: config.dynamodb.tableMain,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          FilterExpression: '#status = :status',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
            ':sk': 'SESSION#',
            ':status': 'ACTIVE',
          },
        })
      );

      expect(sessions.Items!.length).toBe(3);
    });

    it('should revoke oldest sessions when limit exceeded', async () => {
      const maxSessions = 10;

      // Create more than max sessions
      for (let i = 0; i < maxSessions + 2; i++) {
        await authService.signIn(
          { email: userEmail, password: testPassword },
          {
            userAgent: `Device ${i}`,
            ip: `203.0.113.${i}`,
            platform: 'web' as const,
          }
        );
      }

      // Verify only maxSessions are active
      const activeSessions = await dynamoClient.send(
        new QueryCommand({
          TableName: config.dynamodb.tableMain,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          FilterExpression: '#status = :status',
          ExpressionAttributeNames: {
            '#status': 'status',
          },
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
            ':sk': 'SESSION#',
            ':status': 'ACTIVE',
          },
        })
      );

      expect(activeSessions.Items!.length).toBeLessThanOrEqual(maxSessions);
    });
  });

  describe('Error Handling and Resilience', () => {
    it('should handle DynamoDB throttling gracefully', async () => {
      // Simulate many concurrent operations
      const operations = Array.from({ length: 50 }, (_, i) =>
        authService.signIn(
          { email: `concurrent_${i}@example.com`, password: testPassword },
          { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
        ).catch(err => err)
      );

      const results = await Promise.allSettled(operations);

      // Most should succeed, some might throttle
      const succeeded = results.filter(r => r.status === 'fulfilled').length;
      expect(succeeded).toBeGreaterThan(0);
    });

    it('should handle Redis connection failures with fallback', async () => {
      // Temporarily disconnect Redis
      await redisClient.quit();

      // Operation should still work (fallback to DynamoDB only)
      await expect(
        authService.signIn(
          { email: `fallback_${Date.now()}@example.com`, password: testPassword },
          { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
        )
      ).resolves.toBeDefined();

      // Reconnect Redis
      redisClient = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        db: 15,
      });
    });

    it('should handle invalid JWT format gracefully', async () => {
      const invalidTokens = [
        'not.a.token',
        'header.payload',
        'too.many.parts.here',
        '',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', // Only header
      ];

      for (const token of invalidTokens) {
        await expect(
          authService.validateAccessToken(token)
        ).rejects.toThrow();
      }
    });
  });

  describe('Performance Benchmarks', () => {
    it('should sign in within 500ms (P95)', async () => {
      const times: number[] = [];

      for (let i = 0; i < 20; i++) {
        const start = Date.now();
        await authService.signIn(
          { email: `perf_${i}@example.com`, password: testPassword },
          { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
        ).catch(() => {});
        const duration = Date.now() - start;
        times.push(duration);
      }

      times.sort((a, b) => a - b);
      const p95 = times[Math.floor(times.length * 0.95)];

      expect(p95).toBeLessThan(500); // P95 should be under 500ms
    });

    it('should validate token from cache within 10ms (P95)', async () => {
      const tokens = await authService.generateTokens(
        { userId: 'user_123', email: 'test@example.com', handle: 'test' },
        'session_123',
        { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' }
      );

      // Warm up cache
      await authService.validateAccessToken(tokens.accessToken);

      const times: number[] = [];

      for (let i = 0; i < 100; i++) {
        const start = Date.now();
        await authService.validateAccessToken(tokens.accessToken);
        const duration = Date.now() - start;
        times.push(duration);
      }

      times.sort((a, b) => a - b);
      const p95 = times[Math.floor(times.length * 0.95)];

      expect(p95).toBeLessThan(10); // Cached validation should be very fast
    });
  });
});
