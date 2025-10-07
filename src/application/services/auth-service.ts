/**
 * Authentication Service
 * Handles user authentication with AWS Cognito and OAuth providers
 */

import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  SignUpCommand,
  ConfirmSignUpCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  GetUserCommand,
  GlobalSignOutCommand,
  type AuthFlowType,
} from '@aws-sdk/client-cognito-identity-provider';

import { config } from '@config/index.js';
import { SessionFactory, type Session } from '@domain/entities/extended.js';
import type { SessionRepository } from '@domain/repositories/index.js';
import { logger } from '@observability/logger.js';
import {
  UnauthorizedError,
  InvalidCredentialsError,
  TokenExpiredError,
  TokenInvalidError,
  ValidationError,
  MFARequiredError,
} from '@utils/errors.js';
import * as JWT from 'jsonwebtoken';
import { nanoid } from 'nanoid';

type JwtPayload = JWT.JwtPayload;

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface SignUpParams {
  email: string;
  password: string;
  handle: string;
  displayName: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  idToken?: string;
  expiresIn: number;
}

export interface JWTPayload extends JwtPayload {
  userId: string;
  email: string;
  handle: string;
  jti: string;
  sessionId: string;
  type: 'access' | 'refresh';
}

export interface DeviceInfo {
  userAgent: string;
  ipAddress: string;
  platform?: string;
  browser?: string;
}

/**
 * Authentication Service
 * Manages user authentication, session creation, and token generation
 */
export class AuthService {
  private readonly cognitoClient: CognitoIdentityProviderClient;
  private readonly sessionRepository: SessionRepository;
  private readonly jwtSecret: string;
  private readonly jwtRefreshSecret: string;
  private readonly accessTokenTTL = 15 * 60; // 15 minutes
  private readonly refreshTokenTTL = 30 * 24 * 60 * 60; // 30 days

  constructor(sessionRepository: SessionRepository) {
    this.cognitoClient = new CognitoIdentityProviderClient({
      region: config.region,
    });
    this.sessionRepository = sessionRepository;
    this.jwtSecret = config.auth.jwtSecret;
    this.jwtRefreshSecret = config.auth.jwtRefreshSecret;
  }

  /**
   * Sign up a new user with email and password
   */
  async signUp(params: SignUpParams): Promise<{ userId: string; confirmationRequired: boolean }> {
    try {
      const result = await this.cognitoClient.send(
        new SignUpCommand({
          ClientId: config.cognito.clientId,
          Username: params.email,
          Password: params.password,
          UserAttributes: [
            { Name: 'email', Value: params.email },
            { Name: 'preferred_username', Value: params.handle },
            { Name: 'name', Value: params.displayName },
          ],
        }),
      );

      logger.info({ email: params.email, userId: result.UserSub }, 'User signed up');

      return {
        userId: result.UserSub!,
        confirmationRequired: !result.UserConfirmed,
      };
    } catch (error) {
      logger.error({ error, email: params.email }, 'Sign up failed');
      throw new ValidationError('Sign up failed', { error });
    }
  }

  /**
   * Confirm user sign up with verification code
   */
  async confirmSignUp(email: string, code: string): Promise<void> {
    try {
      await this.cognitoClient.send(
        new ConfirmSignUpCommand({
          ClientId: config.cognito.clientId,
          Username: email,
          ConfirmationCode: code,
        }),
      );

      logger.info({ email }, 'User confirmed');
    } catch (error) {
      logger.error({ error, email }, 'Confirmation failed');
      throw new ValidationError('Invalid confirmation code');
    }
  }

  /**
   * Sign in with email and password
   */
  async signIn(credentials: AuthCredentials, deviceInfo: DeviceInfo): Promise<{
    tokens: AuthTokens;
    session: Session;
    requiresMFA: boolean;
  }> {
    try {
      const result = await this.cognitoClient.send(
        new InitiateAuthCommand({
          ClientId: config.cognito.clientId,
          AuthFlow: 'USER_PASSWORD_AUTH' as AuthFlowType,
          AuthParameters: {
            USERNAME: credentials.email,
            PASSWORD: credentials.password,
          },
        }),
      );

      // Check for MFA challenge
      if (result.ChallengeName === 'SMS_MFA' || result.ChallengeName === 'SOFTWARE_TOKEN_MFA') {
        throw new MFARequiredError('MFA verification required', {
          challengeName: result.ChallengeName,
          session: result.Session,
        });
      }

      if (!result.AuthenticationResult) {
        throw new InvalidCredentialsError('Authentication failed');
      }

      // Get user details from Cognito
      const userResult = await this.cognitoClient.send(
        new GetUserCommand({
          AccessToken: result.AuthenticationResult.AccessToken!,
        }),
      );

      const userId = userResult.UserAttributes?.find(attr => attr.Name === 'sub')?.Value!;
      const email = userResult.UserAttributes?.find(attr => attr.Name === 'email')?.Value!;
      const handle = userResult.UserAttributes?.find(attr => attr.Name === 'preferred_username')?.Value!;

      // Generate custom JWT tokens with session tracking
      const jti = nanoid();
      const sessionId = nanoid();
  const deviceFingerprint = this.generateDeviceFingerprint(deviceInfo);

      const accessToken = this.generateAccessToken({
        userId,
        email,
        handle,
        jti,
        sessionId,
      });

      const refreshToken = this.generateRefreshToken({
        userId,
        email,
        handle,
        jti,
        sessionId,
      });

      // Create session record
      const session = SessionFactory.create({
        userId,
        accessToken,
        refreshToken,
        jti,
        device: {
          fingerprint: deviceFingerprint,
          userAgent: deviceInfo.userAgent,
          ip: deviceInfo.ipAddress,
          platform: deviceInfo.platform || '',
          browser: deviceInfo.browser || '',
        },
        accessTTL: this.accessTokenTTL,
        refreshTTL: this.refreshTokenTTL,
      });

      await this.sessionRepository.create(session);

      logger.info({ userId, sessionId }, 'User signed in');

      return {
        tokens: {
          accessToken,
          refreshToken,
          idToken: result.AuthenticationResult.IdToken,
          expiresIn: this.accessTokenTTL,
        },
        session,
        requiresMFA: false,
      };
    } catch (error) {
      if (error instanceof MFARequiredError) {
        throw error;
      }
      logger.error({ error, email: credentials.email }, 'Sign in failed');
      throw new InvalidCredentialsError('Invalid email or password');
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string, deviceInfo: DeviceInfo): Promise<AuthTokens> {
    try {
      // Verify refresh token
      const payload = this.verifyRefreshToken(refreshToken);

      // Check if session is still valid
  const session = await this.sessionRepository.findByJti(payload.jti);
      if (!session || session.status !== 'ACTIVE') {
        throw new UnauthorizedError('Session expired or revoked');
      }

      // Verify device fingerprint for security
      const currentFingerprint = this.generateDeviceFingerprint(deviceInfo);
  if (session.device?.fingerprint && session.device.fingerprint !== currentFingerprint) {
        logger.warn(
          { userId: payload.userId, sessionId: session.id },
          'Device fingerprint mismatch during refresh',
        );
        // In production, you might want to revoke the session here
      }

      // Generate new access token (same jti for session continuity)
      const newAccessToken = this.generateAccessToken({
        userId: payload.userId,
        email: payload.email,
        handle: payload.handle,
        jti: payload.jti,
        sessionId: payload.sessionId,
      });

      // Optionally rotate refresh token for enhanced security
      const newRefreshToken = this.generateRefreshToken({
        userId: payload.userId,
        email: payload.email,
        handle: payload.handle,
        jti: payload.jti,
        sessionId: payload.sessionId,
      });

      // Update session last seen
      await this.sessionRepository.updateLastSeen(session.id);

      logger.info({ userId: payload.userId, sessionId: session.id }, 'Token refreshed');

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn: this.accessTokenTTL,
      };
    } catch (error) {
      if (error instanceof TokenExpiredError || error instanceof TokenInvalidError) {
        throw error;
      }
      logger.error({ error }, 'Token refresh failed');
      throw new UnauthorizedError('Invalid refresh token');
    }
  }

  /**
   * Validate access token and return payload
   */
  async validateAccessToken(token: string): Promise<JWTPayload> {
    try {
  const payload = JWT.verify(token, this.jwtSecret) as JWTPayload;

      if (payload.type !== 'access') {
        throw new TokenInvalidError('Invalid token type');
      }

      // Check if session is still valid and not revoked
      const session = await this.sessionRepository.findByJti(payload.jti);
      if (!session || session.status !== 'ACTIVE') {
        throw new UnauthorizedError('Session expired or revoked');
      }

      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      if ((error as Error).name === 'TokenExpiredError') {
        throw new TokenExpiredError('Access token expired');
      }
      throw new TokenInvalidError('Invalid access token');
    }
  }

  /**
   * Sign out user and revoke session
   */
  async signOut(userId: string, sessionId: string): Promise<void> {
    try {
      // Revoke session in our database
      await this.sessionRepository.revoke(sessionId);

      // Optionally sign out from Cognito (requires access token)
      // await this.cognitoClient.send(new GlobalSignOutCommand({ AccessToken }));

      logger.info({ userId, sessionId }, 'User signed out');
    } catch (error) {
      logger.error({ error, userId, sessionId }, 'Sign out failed');
      throw error;
    }
  }

  /**
   * Sign out from all devices (revoke all sessions)
   */
  async signOutAllDevices(userId: string): Promise<void> {
    try {
      await this.sessionRepository.revokeAll(userId);

      logger.info({ userId }, 'User signed out from all devices');
    } catch (error) {
      logger.error({ error, userId }, 'Sign out all devices failed');
      throw error;
    }
  }

  /**
   * Initiate password reset
   */
  async forgotPassword(email: string): Promise<void> {
    try {
      await this.cognitoClient.send(
        new ForgotPasswordCommand({
          ClientId: config.cognito.clientId,
          Username: email,
        }),
      );

      logger.info({ email }, 'Password reset initiated');
    } catch (error) {
      logger.error({ error, email }, 'Forgot password failed');
      // Don't reveal if email exists - always succeed
    }
  }

  /**
   * Confirm password reset with code
   */
  async confirmForgotPassword(email: string, code: string, newPassword: string): Promise<void> {
    try {
      await this.cognitoClient.send(
        new ConfirmForgotPasswordCommand({
          ClientId: config.cognito.clientId,
          Username: email,
          ConfirmationCode: code,
          Password: newPassword,
        }),
      );

      logger.info({ email }, 'Password reset confirmed');
    } catch (error) {
      logger.error({ error, email }, 'Password reset confirmation failed');
      throw new ValidationError('Invalid confirmation code or password');
    }
  }

  /**
   * Generate OAuth authorization URL for Google
   */
  getGoogleAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: config.oauth.google.clientId,
      redirect_uri: config.oauth.google.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      access_type: 'offline',
      prompt: 'consent',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  /**
   * Handle OAuth callback (simplified - full implementation requires token exchange)
   */
  async handleOAuthCallback(code: string, state: string): Promise<{ userId: string; tokens: AuthTokens }> {
    // TODO: Implement full OAuth flow
    // 1. Verify state parameter
    // 2. Exchange code for tokens with provider
    // 3. Get user info from provider
    // 4. Create or link user in Cognito
    // 5. Generate our JWT tokens
    // 6. Create session

    logger.info({ state }, 'OAuth callback received');
    throw new Error('OAuth callback not fully implemented');
  }

  // Private helper methods

  private generateAccessToken(payload: Omit<JWTPayload, 'type' | 'iat' | 'exp'>): string {
  return JWT.sign(
      { ...payload, type: 'access' },
      this.jwtSecret,
      {
        expiresIn: this.accessTokenTTL,
        algorithm: 'HS256',
      },
    );
  }

  private generateRefreshToken(payload: Omit<JWTPayload, 'type' | 'iat' | 'exp'>): string {
  return JWT.sign(
      { ...payload, type: 'refresh' },
      this.jwtRefreshSecret,
      {
        expiresIn: this.refreshTokenTTL,
        algorithm: 'HS256',
      },
    );
  }

  private verifyRefreshToken(token: string): JWTPayload {
    try {
  const payload = JWT.verify(token, this.jwtRefreshSecret) as JWTPayload;

      if (payload.type !== 'refresh') {
        throw new TokenInvalidError('Invalid token type');
      }

      return payload;
    } catch (error) {
      if ((error as Error).name === 'TokenExpiredError') {
        throw new TokenExpiredError('Refresh token expired');
      }
      throw new TokenInvalidError('Invalid refresh token');
    }
  }

  private generateDeviceFingerprint(deviceInfo: DeviceInfo): string {
    // Simple fingerprint - in production use a proper device fingerprinting library
    const data = `${deviceInfo.userAgent}|${deviceInfo.ipAddress}|${deviceInfo.platform || ''}`;
    
    // Simple hash function
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    return Math.abs(hash).toString(36);
  }
}
