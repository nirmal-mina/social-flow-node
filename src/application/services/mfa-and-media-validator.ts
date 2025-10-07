/**
 * Multi-Factor Authentication Service
 * TOTP-based MFA with backup codes
 */

import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { logger } from '@observability/logger.js';
import { ValidationError } from '@utils/errors.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface MFASetup {
  secret: string;
  qrCodeUrl: string;
  backupCodes: string[];
}

export interface MFAVerification {
  isValid: boolean;
  usedBackupCode?: boolean;
}

/**
 * MFA Service
 * Handles TOTP setup and verification
 */
export class MFAService {
  private readonly cache: CacheService;
  private readonly appName = 'SocialFlow';

  constructor(cache: CacheService) {
    this.cache = cache;
  }

  /**
   * Setup MFA for a user
   */
  async setupMFA(userId: string, email: string): Promise<MFASetup> {
    try {
      // Generate secret
      const secret = authenticator.generateSecret();

      // Generate OTP auth URL
      const otpauthUrl = authenticator.keyuri(email, this.appName, secret);

      // Generate QR code
      const qrCodeUrl = await QRCode.toDataURL(otpauthUrl);

      // Generate backup codes
      const backupCodes = this.generateBackupCodes(8);

      // Store MFA setup temporarily (until confirmed)
      await this.cache.set(
        `mfa:setup:${userId}`,
        {
          secret,
          backupCodes: backupCodes.map(code => this.hashBackupCode(code)),
          setupAt: new Date(),
        },
        15 * 60, // 15 minutes
      );

      logger.info({ userId }, 'MFA setup initiated');

      return {
        secret,
        qrCodeUrl,
        backupCodes,
      };
    } catch (error) {
      logger.error({ error, userId }, 'MFA setup failed');
      throw new ValidationError('Failed to setup MFA');
    }
  }

  /**
   * Verify TOTP token during setup
   */
  async verifySetupToken(userId: string, token: string): Promise<boolean> {
    try {
      const setupData = await this.cache.get<{
        secret: string;
        backupCodes: string[];
        setupAt: Date;
      }>(`mfa:setup:${userId}`);

      if (!setupData) {
        throw new ValidationError('MFA setup not found or expired');
      }

      const isValid = authenticator.verify({
        token,
        secret: setupData.secret,
      });

      if (isValid) {
        // Move from setup to active
        await this.cache.set(
          `mfa:active:${userId}`,
          {
            secret: setupData.secret,
            backupCodes: setupData.backupCodes,
            enabledAt: new Date(),
          },
          0, // No expiration
        );

        // Clear setup data
        await this.cache.delete(`mfa:setup:${userId}`);

        logger.info({ userId }, 'MFA enabled');
      }

      return isValid;
    } catch (error) {
      logger.error({ error, userId }, 'MFA verification failed');
      return false;
    }
  }

  /**
   * Verify TOTP token during login
   */
  async verifyLoginToken(userId: string, token: string): Promise<MFAVerification> {
    try {
      const mfaData = await this.cache.get<{
        secret: string;
        backupCodes: string[];
        enabledAt: Date;
      }>(`mfa:active:${userId}`);

      if (!mfaData) {
        throw new ValidationError('MFA not enabled for this user');
      }

      // Try TOTP verification first
      const isValidTotp = authenticator.verify({
        token,
        secret: mfaData.secret,
      });

      if (isValidTotp) {
        return { isValid: true, usedBackupCode: false };
      }

      // Try backup codes
      const tokenHash = this.hashBackupCode(token);
      const backupCodeIndex = mfaData.backupCodes.indexOf(tokenHash);

      if (backupCodeIndex !== -1) {
        // Remove used backup code
        mfaData.backupCodes.splice(backupCodeIndex, 1);
        await this.cache.set(`mfa:active:${userId}`, mfaData, 0);

        logger.info({ userId, remainingBackupCodes: mfaData.backupCodes.length }, 'Backup code used');

        return { isValid: true, usedBackupCode: true };
      }

      return { isValid: false };
    } catch (error) {
      logger.error({ error, userId }, 'MFA login verification failed');
      return { isValid: false };
    }
  }

  /**
   * Disable MFA for a user
   */
  async disableMFA(userId: string): Promise<void> {
    await this.cache.delete(`mfa:active:${userId}`);
    await this.cache.delete(`mfa:setup:${userId}`);

    logger.info({ userId }, 'MFA disabled');
  }

  /**
   * Check if MFA is enabled for a user
   */
  async isMFAEnabled(userId: string): Promise<boolean> {
    return await this.cache.exists(`mfa:active:${userId}`);
  }

  /**
   * Generate new backup codes (after all used)
   */
  async regenerateBackupCodes(userId: string): Promise<string[]> {
    const mfaData = await this.cache.get<{
      secret: string;
      backupCodes: string[];
      enabledAt: Date;
    }>(`mfa:active:${userId}`);

    if (!mfaData) {
      throw new ValidationError('MFA not enabled for this user');
    }

    const newBackupCodes = this.generateBackupCodes(8);
    mfaData.backupCodes = newBackupCodes.map(code => this.hashBackupCode(code));

    await this.cache.set(`mfa:active:${userId}`, mfaData, 0);

    logger.info({ userId }, 'Backup codes regenerated');

    return newBackupCodes;
  }

  /**
   * Generate random backup codes
   */
  private generateBackupCodes(count: number): string[] {
    const codes: string[] = [];
    
    for (let i = 0; i < count; i++) {
      // Generate 8-character alphanumeric code
      const code = Array.from({ length: 8 }, () =>
        '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 36)]
      ).join('');
      
      codes.push(code);
    }
    
    return codes;
  }

  /**
   * Hash backup code for storage
   */
  private hashBackupCode(code: string): string {
    // Simple hash - in production use crypto.createHash
    let hash = 0;
    for (let i = 0; i < code.length; i++) {
      const char = code.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }
}

/**
 * Media Validator Service
 * Validates file uploads for security and compliance
 */
export class MediaValidator {
  // File size limits (bytes)
  private readonly limits = {
    image: {
      maxSize: 10 * 1024 * 1024, // 10 MB
      allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
      allowedExtensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    },
    video: {
      maxSize: 500 * 1024 * 1024, // 500 MB (standard users)
      maxSizePremium: 2 * 1024 * 1024 * 1024, // 2 GB (premium users)
      maxDuration: 15 * 60, // 15 minutes (standard)
      maxDurationPremium: 2 * 60 * 60, // 2 hours (premium)
      allowedTypes: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
      allowedExtensions: ['mp4', 'webm', 'mov', 'mkv'],
    },
    audio: {
      maxSize: 50 * 1024 * 1024, // 50 MB
      maxDuration: 10 * 60, // 10 minutes
      allowedTypes: ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm'],
      allowedExtensions: ['mp3', 'mp4', 'wav', 'webm', 'm4a'],
    },
    document: {
      maxSize: 5 * 1024 * 1024, // 5 MB
      allowedTypes: ['application/pdf', 'text/plain'],
      allowedExtensions: ['pdf', 'txt'],
    },
  };

  // Magic bytes for file type verification
  private readonly magicBytes: Record<string, string[]> = {
    'image/jpeg': ['FFD8FF'],
    'image/png': ['89504E47'],
    'image/gif': ['474946383761', '474946383961'], // GIF87a, GIF89a
    'image/webp': ['52494646'], // RIFF
    'video/mp4': ['66747970'], // ftyp (at offset 4)
    'application/pdf': ['25504446'],
    'video/webm': ['1A45DFA3'],
  };

  /**
   * Validate file upload
   */
  validateFile(params: {
    filename: string;
    mimeType: string;
    size: number;
    type: 'image' | 'video' | 'audio' | 'document';
    isPremiumUser?: boolean;
    buffer?: Buffer;
  }): { valid: boolean; reason?: string } {
    const { filename, mimeType, size, type, isPremiumUser = false, buffer } = params;

    const limits = this.limits[type];

    // Check size
    let maxSize = limits.maxSize;
    if (type === 'video' && isPremiumUser) {
      maxSize = this.limits.video.maxSizePremium;
    }

    if (size > maxSize) {
      return {
        valid: false,
        reason: `File too large. Maximum size: ${this.formatBytes(maxSize)}`,
      };
    }

    if (size === 0) {
      return { valid: false, reason: 'File is empty' };
    }

    // Check MIME type
    if (!limits.allowedTypes.includes(mimeType)) {
      return {
        valid: false,
        reason: `Invalid file type. Allowed: ${limits.allowedTypes.join(', ')}`,
      };
    }

    // Check file extension
    const extension = filename.split('.').pop()?.toLowerCase();
    if (!extension || !limits.allowedExtensions.includes(extension)) {
      return {
        valid: false,
        reason: `Invalid file extension. Allowed: ${limits.allowedExtensions.join(', ')}`,
      };
    }

    // Verify extension matches MIME type
    const expectedExtensions = this.getExpectedExtensions(mimeType);
    if (expectedExtensions && !expectedExtensions.includes(extension)) {
      return {
        valid: false,
        reason: 'File extension does not match content type',
      };
    }

    // Check for path traversal
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return { valid: false, reason: 'Invalid filename (path traversal detected)' };
    }

    // Verify magic bytes if buffer provided
    if (buffer) {
      const magicBytesValid = this.verifyMagicBytes(buffer, mimeType);
      if (!magicBytesValid) {
        return {
          valid: false,
          reason: 'File content does not match declared type',
        };
      }
    }

    return { valid: true };
  }

  /**
   * Validate video duration
   */
  validateVideoDuration(duration: number, isPremiumUser = false): { valid: boolean; reason?: string } {
    const maxDuration = isPremiumUser
      ? this.limits.video.maxDurationPremium
      : this.limits.video.maxDuration;

    if (duration > maxDuration) {
      return {
        valid: false,
        reason: `Video too long. Maximum duration: ${this.formatDuration(maxDuration)}`,
      };
    }

    return { valid: true };
  }

  /**
   * Validate audio duration
   */
  validateAudioDuration(duration: number): { valid: boolean; reason?: string } {
    if (duration > this.limits.audio.maxDuration) {
      return {
        valid: false,
        reason: `Audio too long. Maximum duration: ${this.formatDuration(this.limits.audio.maxDuration)}`,
      };
    }

    return { valid: true };
  }

  /**
   * Verify file magic bytes (file signature)
   */
  private verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
    const expectedMagicBytes = this.magicBytes[mimeType];
    if (!expectedMagicBytes) {
      // No magic bytes defined for this type
      return true;
    }

    const fileHeader = buffer.slice(0, 12).toString('hex').toUpperCase();

    // Special case for MP4 - check for 'ftyp' at offset 4
    if (mimeType === 'video/mp4') {
      const ftypHeader = buffer.slice(4, 8).toString('hex').toUpperCase();
      return expectedMagicBytes.some(magic => ftypHeader.startsWith(magic));
    }

    return expectedMagicBytes.some(magic => fileHeader.startsWith(magic));
  }

  /**
   * Get expected file extensions for MIME type
   */
  private getExpectedExtensions(mimeType: string): string[] | null {
    const mapping: Record<string, string[]> = {
      'image/jpeg': ['jpg', 'jpeg'],
      'image/png': ['png'],
      'image/gif': ['gif'],
      'image/webp': ['webp'],
      'video/mp4': ['mp4'],
      'video/webm': ['webm'],
      'video/quicktime': ['mov'],
      'video/x-matroska': ['mkv'],
      'audio/mpeg': ['mp3'],
      'audio/mp4': ['mp4', 'm4a'],
      'audio/wav': ['wav'],
      'audio/webm': ['webm'],
      'application/pdf': ['pdf'],
      'text/plain': ['txt'],
    };

    return mapping[mimeType] || null;
  }

  /**
   * Format bytes for display
   */
  private formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }

  /**
   * Format duration for display
   */
  private formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }
}
