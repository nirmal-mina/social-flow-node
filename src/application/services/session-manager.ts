/**
 * Session Manager
 * Redis-backed session management with device tracking and anomaly detection
 */

import type { CacheService } from '@domain/repositories/index.js';
import { logger } from '@observability/logger.js';
import { UnauthorizedError } from '@utils/errors.js';

export interface SessionDevice {
  userAgent: string;
  ipAddress: string;
  platform?: string;
  browser?: string;
  location?: GeoLocation;
}

export interface GeoLocation {
  country: string;
  region?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}

export interface SessionMetadata {
  userId: string;
  sessionId: string;
  jti: string;
  device: SessionDevice;
  createdAt: Date;
  lastSeenAt: Date;
  activityCount: number;
}

export interface AnomalyCheckResult {
  isAnomalous: boolean;
  reasons: string[];
  riskScore: number; // 0-1
}

/**
 * Session Manager
 * Manages active sessions with Redis for fast lookups and blacklisting
 */
export class SessionManager {
  private readonly cache: CacheService;
  private readonly sessionTTL = 30 * 24 * 60 * 60; // 30 days
  private readonly blacklistTTL = 30 * 24 * 60 * 60; // 30 days
  private readonly anomalyThreshold = 0.7; // Risk score threshold

  constructor(cache: CacheService) {
    this.cache = cache;
  }

  /**
   * Store session metadata in Redis
   */
  async createSession(metadata: Omit<SessionMetadata, 'activityCount'>): Promise<void> {
    const key = this.getSessionKey(metadata.sessionId);
    
    const sessionData: SessionMetadata = {
      ...metadata,
      activityCount: 0,
    };

    await this.cache.set(key, sessionData, this.sessionTTL);
    
    // Track user's active sessions
    const userSessionsKey = this.getUserSessionsKey(metadata.userId);
    await this.cache.set(
      `${userSessionsKey}:${metadata.sessionId}`,
      { sessionId: metadata.sessionId, createdAt: metadata.createdAt },
      this.sessionTTL,
    );

    logger.debug({ userId: metadata.userId, sessionId: metadata.sessionId }, 'Session created in cache');
  }

  /**
   * Get session metadata
   */
  async getSession(sessionId: string): Promise<SessionMetadata | null> {
    const key = this.getSessionKey(sessionId);
    const session = await this.cache.get<SessionMetadata>(key);
    
    if (!session) {
      return null;
    }

    // Check if session is blacklisted
    const isBlacklisted = await this.isJtiBlacklisted(session.jti);
    if (isBlacklisted) {
      logger.warn({ sessionId, jti: session.jti }, 'Attempted to use blacklisted session');
      return null;
    }

    return session;
  }

  /**
   * Update session last seen timestamp and increment activity
   */
  async updateSessionActivity(sessionId: string): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) return;

    session.lastSeenAt = new Date();
    session.activityCount += 1;

    const key = this.getSessionKey(sessionId);
    await this.cache.set(key, session, this.sessionTTL);
  }

  /**
   * Get all active sessions for a user
   */
  async getUserSessions(userId: string): Promise<SessionMetadata[]> {
    const pattern = `${this.getUserSessionsKey(userId)}:*`;
    
    // Note: In production, use Redis SCAN instead of KEYS for large datasets
    // This is a simplified implementation
    const sessions: SessionMetadata[] = [];
    
    // This would need to be implemented with proper Redis scanning
    // For now, return empty array - full implementation requires Redis client with scan support
    logger.debug({ userId, pattern }, 'Getting user sessions');
    
    return sessions;
  }

  /**
   * Revoke a specific session
   */
  async revokeSession(sessionId: string): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) return;

    // Add jti to blacklist
    await this.blacklistJti(session.jti);

    // Remove session from cache
    const key = this.getSessionKey(sessionId);
    await this.cache.delete(key);

    // Remove from user's sessions
    const userSessionKey = `${this.getUserSessionsKey(session.userId)}:${sessionId}`;
    await this.cache.delete(userSessionKey);

    logger.info({ sessionId, userId: session.userId }, 'Session revoked');
  }

  /**
   * Revoke all sessions for a user
   */
  async revokeAllUserSessions(userId: string): Promise<void> {
    const sessions = await this.getUserSessions(userId);
    
    for (const session of sessions) {
      await this.revokeSession(session.sessionId);
    }

    logger.info({ userId, count: sessions.length }, 'All user sessions revoked');
  }

  /**
   * Blacklist a JWT jti to prevent replay attacks
   */
  async blacklistJti(jti: string): Promise<void> {
    const key = this.getBlacklistKey(jti);
    await this.cache.set(key, { blacklistedAt: new Date() }, this.blacklistTTL);
  }

  /**
   * Check if jti is blacklisted
   */
  async isJtiBlacklisted(jti: string): Promise<boolean> {
    const key = this.getBlacklistKey(jti);
    return await this.cache.exists(key);
  }

  /**
   * Generate device fingerprint
   */
  generateDeviceFingerprint(device: SessionDevice): string {
    const components = [
      device.userAgent,
      device.ipAddress,
      device.platform || '',
      device.browser || '',
    ];
    
    const data = components.join('|');
    
    // Simple hash
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    return Math.abs(hash).toString(36);
  }

  /**
   * Detect anomalous session activity
   */
  async detectAnomalies(
    sessionId: string,
    currentDevice: SessionDevice,
  ): Promise<AnomalyCheckResult> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return { isAnomalous: true, reasons: ['Session not found'], riskScore: 1.0 };
    }

    const reasons: string[] = [];
    let riskScore = 0;

    // Check 1: Device fingerprint mismatch
    const currentFingerprint = this.generateDeviceFingerprint(currentDevice);
    const originalFingerprint = this.generateDeviceFingerprint(session.device);
    
    if (currentFingerprint !== originalFingerprint) {
      reasons.push('Device fingerprint changed');
      riskScore += 0.4;
    }

    // Check 2: IP address change
    if (currentDevice.ipAddress !== session.device.ipAddress) {
      reasons.push('IP address changed');
      riskScore += 0.3;
      
      // Check for impossible travel (if geolocation data available)
      if (session.device.location && currentDevice.location) {
        const timeSinceLastSeen = Date.now() - session.lastSeenAt.getTime();
        const distance = this.calculateDistance(
          session.device.location,
          currentDevice.location,
        );
        
        // Impossible travel detection (simplified)
        // If distance > 1000km and time < 1 hour, it's suspicious
        const maxReasonableSpeed = 1000; // km/h
        const hoursSinceLastSeen = timeSinceLastSeen / (1000 * 60 * 60);
        const travelSpeed = distance / Math.max(hoursSinceLastSeen, 0.1);
        
        if (travelSpeed > maxReasonableSpeed) {
          reasons.push(`Impossible travel detected: ${distance.toFixed(0)}km in ${hoursSinceLastSeen.toFixed(1)}h`);
          riskScore += 0.5;
        }
      }
    }

    // Check 3: User agent change
    if (currentDevice.userAgent !== session.device.userAgent) {
      reasons.push('User agent changed');
      riskScore += 0.2;
    }

    // Check 4: Excessive activity rate (potential bot)
    const sessionAgeHours = (Date.now() - session.createdAt.getTime()) / (1000 * 60 * 60);
    const activityRate = session.activityCount / Math.max(sessionAgeHours, 0.1);
    
    if (activityRate > 100) { // More than 100 requests per hour
      reasons.push(`High activity rate: ${activityRate.toFixed(0)} req/hour`);
      riskScore += 0.3;
    }

    riskScore = Math.min(riskScore, 1.0);

    const isAnomalous = riskScore >= this.anomalyThreshold;

    if (isAnomalous) {
      logger.warn(
        { sessionId, userId: session.userId, riskScore, reasons },
        'Anomalous session activity detected',
      );
    }

    return { isAnomalous, reasons, riskScore };
  }

  /**
   * Validate session and check for anomalies
   */
  async validateSession(
    sessionId: string,
    currentDevice: SessionDevice,
  ): Promise<SessionMetadata> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new UnauthorizedError('Session not found or expired');
    }

    // Check for anomalies
    const anomalyCheck = await this.detectAnomalies(sessionId, currentDevice);
    
    if (anomalyCheck.isAnomalous) {
      // In production, you might want to:
      // 1. Challenge the user with MFA
      // 2. Send security alert
      // 3. Auto-revoke session if risk is very high
      
      if (anomalyCheck.riskScore > 0.9) {
        await this.revokeSession(sessionId);
        throw new UnauthorizedError('Session revoked due to suspicious activity');
      }
      
      // Log warning but allow continuation
      logger.warn(
        { sessionId, userId: session.userId, anomaly: anomalyCheck },
        'Session showing anomalous behavior',
      );
    }

    // Update activity
    await this.updateSessionActivity(sessionId);

    return session;
  }

  /**
   * Calculate distance between two geographic points (Haversine formula)
   */
  private calculateDistance(loc1: GeoLocation, loc2: GeoLocation): number {
    if (!loc1.latitude || !loc1.longitude || !loc2.latitude || !loc2.longitude) {
      return 0;
    }

    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(loc2.latitude - loc1.latitude);
    const dLon = this.toRad(loc2.longitude - loc1.longitude);
    
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(loc1.latitude)) *
        Math.cos(this.toRad(loc2.latitude)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  // Key generation helpers
  private getSessionKey(sessionId: string): string {
    return `session:${sessionId}`;
  }

  private getUserSessionsKey(userId: string): string {
    return `user:${userId}:sessions`;
  }

  private getBlacklistKey(jti: string): string {
    return `blacklist:jti:${jti}`;
  }
}
