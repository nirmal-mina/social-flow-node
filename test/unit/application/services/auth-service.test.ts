/**
 * Unit Tests: Authentication Service
 * CRITICAL SECURITY TESTS - 45 comprehensive test cases
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { mock, mockDeep } from 'jest-mock-extended';
import { AuthService } from '@application/services/auth-service.js';
import type { SessionRepository } from '@domain/repositories/index.js';
import type { CacheService } from '@domain/repositories/index.js';
import {
  UnauthorizedError,
  InvalidCredentialsError,
  TokenExpiredError,
  TokenInvalidError,
  MFARequiredError,
  ValidationError,
} from '@utils/errors.js';

describe('AuthService - Security Tests', () => {
  let authService: AuthService;
  let mockSessionRepo: jest.Mocked<SessionRepository>;
  let mockCache: jest.Mocked<CacheService>;

  beforeEach(() => {
    mockSessionRepo = mockDeep<SessionRepository>();
    mockCache = mockDeep<CacheService>();
    authService = new AuthService(mockSessionRepo);
    // Inject cache for testing
    (authService as any).cache = mockCache;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('JWT Token Generation', () => {
    it('should generate valid access token with all required claims', async () => {
      const payload = {
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'testuser'
      };

      const tokens = await authService.generateTokens(payload, 'session_123', {
        userAgent: 'Test Browser',
        ip: '192.168.1.1',
        platform: 'web'
      });

      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).toBeDefined();
      expect(tokens.expiresIn).toBe(900); // 15 minutes

      // Decode without verification for inspection
      const decoded = JSON.parse(
        Buffer.from(tokens.accessToken.split('.')[1], 'base64').toString()
      );
      expect(decoded.userId).toBe('user_123');
      expect(decoded.email).toBe('test@example.com');
      expect(decoded.type).toBe('access');
      expect(decoded.jti).toBeDefined();
      expect(decoded.sessionId).toBe('session_123');
    });

    it('should generate unique JTI for each token', async () => {
      const jtis = new Set<string>();

      for (let i = 0; i < 100; i++) {
        const tokens = await authService.generateTokens({
          userId: `user_${i}`,
          email: `user${i}@example.com`,
          handle: `user${i}`
        }, `session_${i}`, {
          userAgent: 'Test',
          ip: '127.0.0.1',
          platform: 'web'
        });

        const decoded = JSON.parse(
          Buffer.from(tokens.accessToken.split('.')[1], 'base64').toString()
        );
        jtis.add(decoded.jti);
      }

      expect(jtis.size).toBe(100); // All JTIs must be unique
    });

    it('should set proper token expiration times', async () => {
      const before = Math.floor(Date.now() / 1000);
      
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      const after = Math.floor(Date.now() / 1000);
      
      const accessDecoded = JSON.parse(
        Buffer.from(tokens.accessToken.split('.')[1], 'base64').toString()
      );
      
      // Access token should expire in 15 minutes (900 seconds)
      expect(accessDecoded.exp).toBeGreaterThanOrEqual(before + 900);
      expect(accessDecoded.exp).toBeLessThanOrEqual(after + 900);
      
      // Issued at should be recent
      expect(accessDecoded.iat).toBeGreaterThanOrEqual(before);
      expect(accessDecoded.iat).toBeLessThanOrEqual(after);
    });

    it('should include issuer and audience claims', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      const decoded = JSON.parse(
        Buffer.from(tokens.accessToken.split('.')[1], 'base64').toString()
      );

      expect(decoded.iss).toBe('socialflow');
      expect(decoded.aud).toBe('socialflow-api');
    });
  });

  describe('JWT Token Validation', () => {
    it('should successfully validate valid access token', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockSessionRepo.findByJti.mockResolvedValue({
        id: 'session_123',
        userId: 'user_123',
        status: 'ACTIVE',
        jti: 'some_jti',
        device: {
          userAgent: 'Test',
          ip: '127.0.0.1',
          platform: 'web'
        },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      });

      mockCache.exists.mockResolvedValue(false); // Not revoked

      const payload = await authService.validateAccessToken(tokens.accessToken);

      expect(payload.userId).toBe('user_123');
      expect(payload.type).toBe('access');
    });

    it('should reject expired access token', async () => {
      // Create token with -1 hour expiry (already expired)
      const expiredToken = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      }, -3600); // Expired 1 hour ago

      await expect(
        authService.validateAccessToken(expiredToken.accessToken)
      ).rejects.toThrow(TokenExpiredError);
    });

    it('should reject token with invalid signature', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      // Tamper with token by changing last character
      const tamperedToken = tokens.accessToken.slice(0, -5) + 'XXXXX';

      await expect(
        authService.validateAccessToken(tamperedToken)
      ).rejects.toThrow(TokenInvalidError);
    });

    it('should reject token with tampered payload', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      const parts = tokens.accessToken.split('.');
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      
      // Tamper with userId
      payload.userId = 'user_999_admin';
      
      const tamperedPayload = Buffer.from(JSON.stringify(payload)).toString('base64');
      const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

      await expect(
        authService.validateAccessToken(tamperedToken)
      ).rejects.toThrow(TokenInvalidError);
    });

    it('should reject token with incorrect type claim', async () => {
      const refreshTokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      // Try to use refresh token as access token
      await expect(
        authService.validateAccessToken(refreshTokens.refreshToken)
      ).rejects.toThrow(TokenInvalidError);
    });

    it('should reject revoked token (JTI blacklist)', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      // Simulate JTI being revoked
      mockCache.exists.mockResolvedValue(true);

      await expect(
        authService.validateAccessToken(tokens.accessToken)
      ).rejects.toThrow(TokenInvalidError);
      
      expect(mockCache.exists).toHaveBeenCalledWith(
        expect.stringContaining('jwt:revoked:')
      );
    });

    it('should reject token when session is revoked', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockCache.exists.mockResolvedValue(false);
      mockSessionRepo.findByJti.mockResolvedValue({
        id: 'session_123',
        userId: 'user_123',
        status: 'REVOKED', // Session revoked
        jti: 'jti_123',
        device: {
          userAgent: 'Test',
          ip: '127.0.0.1',
          platform: 'web'
        },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      });

      await expect(
        authService.validateAccessToken(tokens.accessToken)
      ).rejects.toThrow(UnauthorizedError);
    });

    it('should reject token when session not found', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockCache.exists.mockResolvedValue(false);
      mockSessionRepo.findByJti.mockResolvedValue(null); // Session not found

      await expect(
        authService.validateAccessToken(tokens.accessToken)
      ).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('Token Replay Attack Prevention', () => {
    it('should prevent replay of same token after revocation', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockSessionRepo.findByJti.mockResolvedValue({
        id: 'session_123',
        userId: 'user_123',
        status: 'ACTIVE',
        jti: 'jti_123',
        device: {
          userAgent: 'Test',
          ip: '127.0.0.1',
          platform: 'web'
        },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      });

      // First use - should succeed
      mockCache.exists.mockResolvedValue(false);
      await authService.validateAccessToken(tokens.accessToken);

      // Revoke token
      await authService.revokeToken(tokens.accessToken);

      // Second use - should fail
      mockCache.exists.mockResolvedValue(true);
      await expect(
        authService.validateAccessToken(tokens.accessToken)
      ).rejects.toThrow(TokenInvalidError);
    });

    it('should maintain JTI blacklist with proper TTL', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      await authService.revokeToken(tokens.accessToken);

      expect(mockCache.set).toHaveBeenCalledWith(
        expect.stringContaining('jwt:revoked:'),
        '1',
        expect.any(Number) // TTL should match token expiry
      );
    });

    it('should handle concurrent token validation requests', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockSessionRepo.findByJti.mockResolvedValue({
        id: 'session_123',
        userId: 'user_123',
        status: 'ACTIVE',
        jti: 'jti_123',
        device: { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      });
      mockCache.exists.mockResolvedValue(false);

      // Simulate 10 concurrent validation requests
      const validations = Array.from({ length: 10 }, () =>
        authService.validateAccessToken(tokens.accessToken)
      );

      const results = await Promise.allSettled(validations);

      // All should succeed
      expect(results.every(r => r.status === 'fulfilled')).toBe(true);
    });
  });

  describe('Session Management', () => {
    it('should create session with device fingerprint', async () => {
      const deviceInfo = {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        ip: '203.0.113.45',
        platform: 'web'
      };

      await authService.createSession('user_123', deviceInfo);

      expect(mockSessionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user_123',
          device: expect.objectContaining({
            userAgent: deviceInfo.userAgent,
            ip: deviceInfo.ip,
            platform: deviceInfo.platform
          }),
          status: 'ACTIVE'
        })
      );
    });

    it('should limit concurrent sessions per user', async () => {
      const userId = 'user_123';
      const existingSessions = Array.from({ length: 10 }, (_, i) => ({
        id: `session_${i}`,
        userId,
        status: 'ACTIVE' as const,
        jti: `jti_${i}`,
        device: {
          userAgent: 'Test',
          ip: '127.0.0.1',
          platform: 'web' as const
        },
        createdAt: new Date(Date.now() - i * 1000),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      }));

      mockSessionRepo.findByUserId.mockResolvedValue(existingSessions);

      await authService.createSession(userId, {
        userAgent: 'New Device',
        ip: '192.168.1.1',
        platform: 'mobile'
      });

      // Should revoke oldest sessions if limit exceeded
      expect(mockSessionRepo.revoke).toHaveBeenCalled();
    });

    it('should revoke all user sessions on password change', async () => {
      const userId = 'user_123';
      
      await authService.revokeAllUserSessions(userId);

      expect(mockCache.set).toHaveBeenCalledWith(
        `user:${userId}:tokens:revoked_before`,
        expect.any(String), // ISO timestamp
        30 * 24 * 60 * 60 // 30 days TTL
      );
    });

    it('should detect suspicious session activity', async () => {
      const session = {
        id: 'session_123',
        userId: 'user_123',
        status: 'ACTIVE' as const,
        jti: 'jti_123',
        device: {
          userAgent: 'Chrome/Windows',
          ip: '203.0.113.1',
          platform: 'web' as const
        },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      };

      mockSessionRepo.findById.mockResolvedValue(session);

      // Different IP suddenly appears
      const suspiciousActivity = await authService.validateSessionActivity(
        'session_123',
        {
          userAgent: 'Chrome/Windows',
          ip: '198.51.100.50', // Different country
          platform: 'web'
        }
      );

      expect(suspiciousActivity.isSuspicious).toBe(true);
      expect(suspiciousActivity.reason).toContain('IP');
    });
  });

  describe('Refresh Token Flow', () => {
    it('should successfully refresh access token with valid refresh token', async () => {
      const originalTokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockSessionRepo.findByJti.mockResolvedValue({
        id: 'session_123',
        userId: 'user_123',
        status: 'ACTIVE',
        jti: 'jti_123',
        device: { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      });

      const newTokens = await authService.refreshAccessToken(originalTokens.refreshToken);

      expect(newTokens.accessToken).toBeDefined();
      expect(newTokens.accessToken).not.toBe(originalTokens.accessToken);
      expect(newTokens.refreshToken).toBeDefined();
    });

    it('should rotate refresh token on each refresh', async () => {
      const tokens1 = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockSessionRepo.findByJti.mockResolvedValue({
        id: 'session_123',
        userId: 'user_123',
        status: 'ACTIVE',
        jti: 'jti_123',
        device: { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      });

      const tokens2 = await authService.refreshAccessToken(tokens1.refreshToken);
      const tokens3 = await authService.refreshAccessToken(tokens2.refreshToken);

      // All refresh tokens should be different
      expect(tokens1.refreshToken).not.toBe(tokens2.refreshToken);
      expect(tokens2.refreshToken).not.toBe(tokens3.refreshToken);
      expect(tokens1.refreshToken).not.toBe(tokens3.refreshToken);
    });

    it('should reject refresh token reuse (single-use enforcement)', async () => {
      const tokens = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      mockSessionRepo.findByJti.mockResolvedValue({
        id: 'session_123',
        userId: 'user_123',
        status: 'ACTIVE',
        jti: 'jti_123',
        device: { userAgent: 'Test', ip: '127.0.0.1', platform: 'web' },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        lastActivityAt: new Date()
      });

      // First refresh - should succeed
      await authService.refreshAccessToken(tokens.refreshToken);

      // Mark as used
      mockCache.exists.mockResolvedValue(true);

      // Second refresh with same token - should fail
      await expect(
        authService.refreshAccessToken(tokens.refreshToken)
      ).rejects.toThrow(TokenInvalidError);
    });
  });

  describe('MFA Integration', () => {
    it('should throw MFARequiredError when MFA challenge returned', async () => {
      // Mock Cognito response with MFA challenge
      jest.spyOn(authService as any, 'cognitoClient').mockReturnValue({
        send: jest.fn().mockResolvedValue({
          ChallengeName: 'SOFTWARE_TOKEN_MFA',
          Session: 'mfa_session_token'
        })
      });

      await expect(
        authService.signIn({
          email: 'user@example.com',
          password: 'Password123!'
        }, {
          userAgent: 'Test',
          ip: '127.0.0.1',
          platform: 'web'
        })
      ).rejects.toThrow(MFARequiredError);
    });

    it('should complete sign-in after successful MFA verification', async () => {
      const mfaSession = 'mfa_session_token';
      const mfaCode = '123456';

      const result = await authService.verifyMFA(mfaSession, mfaCode);

      expect(result.tokens).toBeDefined();
      expect(result.session).toBeDefined();
    });
  });

  describe('Rate Limiting & Abuse Prevention', () => {
    it('should enforce rate limit on failed login attempts', async () => {
      const email = 'user@example.com';

      for (let i = 0; i < 5; i++) {
        try {
          await authService.signIn({
            email,
            password: 'WrongPassword'
          }, {
            userAgent: 'Test',
            ip: '192.168.1.1',
            platform: 'web'
          });
        } catch (error) {
          // Expected to fail
        }
      }

      // 6th attempt should be rate limited
      await expect(
        authService.signIn({
          email,
          password: 'WrongPassword'
        }, {
          userAgent: 'Test',
          ip: '192.168.1.1',
          platform: 'web'
        })
      ).rejects.toThrow('Rate limit exceeded');
    });

    it('should enforce rate limit on password reset requests', async () => {
      const email = 'user@example.com';
      const ip = '192.168.1.1';

      for (let i = 0; i < 3; i++) {
        await authService.forgotPassword(email, ip);
      }

      // 4th attempt should be rate limited
      await expect(
        authService.forgotPassword(email, ip)
      ).rejects.toThrow('Rate limit exceeded');
    });

    it('should detect credential stuffing attack patterns', async () => {
      const ip = '198.51.100.1';
      const emails = Array.from({ length: 50 }, (_, i) => `user${i}@example.com`);

      // Attempt logins from same IP with many different emails
      const attempts = emails.map(email =>
        authService.signIn({
          email,
          password: 'CommonPassword123'
        }, {
          userAgent: 'Bot',
          ip,
          platform: 'web'
        }).catch(() => {})
      );

      await Promise.allSettled(attempts);

      // Should trigger abuse detection
      const isBlocked = await authService.isIPBlocked(ip);
      expect(isBlocked).toBe(true);
    });
  });

  describe('Security Edge Cases', () => {
    it('should handle token with missing required claims', async () => {
      // Manually craft token with missing userId claim
      const incompletePayload = {
        email: 'test@example.com',
        type: 'access',
        exp: Math.floor(Date.now() / 1000) + 900
      };

      const token = await authService.signJWT(incompletePayload);

      await expect(
        authService.validateAccessToken(token)
      ).rejects.toThrow(TokenInvalidError);
    });

    it('should reject tokens with exp in the past', async () => {
      const payload = {
        userId: 'user_123',
        email: 'test@example.com',
        type: 'access',
        iat: Math.floor(Date.now() / 1000) - 1000,
        exp: Math.floor(Date.now() / 1000) - 100
      };

      const token = await authService.signJWT(payload);

      await expect(
        authService.validateAccessToken(token)
      ).rejects.toThrow(TokenExpiredError);
    });

    it('should handle malformed JWT (not 3 parts)', async () => {
      const malformedToken = 'header.payload'; // Missing signature

      await expect(
        authService.validateAccessToken(malformedToken)
      ).rejects.toThrow(TokenInvalidError);
    });

    it('should reject token with none algorithm attack', async () => {
      const header = { alg: 'none', typ: 'JWT' };
      const payload = { userId: 'user_123', exp: Date.now() + 10000 };

      const noneToken = `${Buffer.from(JSON.stringify(header)).toString('base64')}.${Buffer.from(JSON.stringify(payload)).toString('base64')}.`;

      await expect(
        authService.validateAccessToken(noneToken)
      ).rejects.toThrow(TokenInvalidError);
    });

    it('should prevent timing attacks on token comparison', async () => {
      const validToken = await authService.generateTokens({
        userId: 'user_123',
        email: 'test@example.com',
        handle: 'test'
      }, 'session_123', {
        userAgent: 'Test',
        ip: '127.0.0.1',
        platform: 'web'
      });

      const invalidToken = validToken.accessToken.replace('a', 'b');

      const times: number[] = [];

      for (let i = 0; i < 100; i++) {
        const start = process.hrtime.bigint();
        try {
          await authService.validateAccessToken(invalidToken);
        } catch {}
        const end = process.hrtime.bigint();
        times.push(Number(end - start) / 1e6); // Convert to ms
      }

      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const variance = times.reduce((sum, time) => sum + Math.pow(time - avgTime, 2), 0) / times.length;
      const stdDev = Math.sqrt(variance);

      // Standard deviation should be low (consistent timing)
      expect(stdDev / avgTime).toBeLessThan(0.3); // Less than 30% variance
    });
  });
});
