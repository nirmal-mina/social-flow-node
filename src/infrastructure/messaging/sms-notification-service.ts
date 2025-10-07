/**
 * SMS Notification Service
 * Sends SMS messages via AWS SNS
 */

import { SNS, PublishCommand } from '@aws-sdk/client-sns';
import { logger } from '@observability/logger.js';
import type { CacheService } from '@domain/repositories/index.js';

export interface SMSRequest {
  phoneNumber: string;
  message: string;
  userId?: string;
}

/**
 * SMS Notification Service
 * AWS SNS integration
 */
export class SMSNotificationService {
  constructor(
    private readonly sns: SNS,
    private readonly cache: CacheService,
  ) {}

  /**
   * Send SMS message
   */
  async send(request: SMSRequest): Promise<void> {
    const { phoneNumber, message, userId } = request;

    logger.info({ phoneNumber, userId }, 'Sending SMS');

    try {
      // Check rate limit
      if (userId) {
        await this.checkRateLimit(userId);
      }

      // Format phone number (E.164 format)
      const formattedNumber = this.formatPhoneNumber(phoneNumber);

      // Send SMS
      const command = new PublishCommand({
        PhoneNumber: formattedNumber,
        Message: message,
        MessageAttributes: {
          'AWS.SNS.SMS.SMSType': {
            DataType: 'String',
            StringValue: 'Transactional', // High priority delivery
          },
        },
      });

      await this.sns.send(command);

      // Update rate limit
      if (userId) {
        await this.incrementSMSCount(userId);
      }

      logger.info({ phoneNumber, userId }, 'SMS sent successfully');
    } catch (error) {
      logger.error({ error, phoneNumber, userId }, 'Failed to send SMS');
      throw error;
    }
  }

  /**
   * Format phone number to E.164 format
   */
  private formatPhoneNumber(phoneNumber: string): string {
    // Remove all non-digit characters
    let cleaned = phoneNumber.replace(/\D/g, '');

    // Add + prefix if not present
    if (!cleaned.startsWith('+')) {
      // Assume US number if no country code
      if (cleaned.length === 10) {
        cleaned = `+1${cleaned}`;
      } else {
        cleaned = `+${cleaned}`;
      }
    }

    return cleaned;
  }

  /**
   * Check SMS rate limit (3 per day per user)
   */
  private async checkRateLimit(userId: string): Promise<void> {
    const count = await this.getSMSCount(userId);
    const limit = 3; // 3 SMS per day

    if (count >= limit) {
      throw new Error(`SMS rate limit exceeded: ${count}/${limit} per day`);
    }
  }

  /**
   * Get SMS count for user today
   */
  private async getSMSCount(userId: string): Promise<number> {
    const key = `sms_count:${userId}:${this.getTodayKey()}`;
    const count = await this.cache.get<number>(key);
    return count || 0;
  }

  /**
   * Increment SMS count
   */
  private async incrementSMSCount(userId: string): Promise<void> {
    const key = `sms_count:${userId}:${this.getTodayKey()}`;
    const count = await this.getSMSCount(userId);
    
    // Set with 24-hour TTL (expires at midnight)
    const ttl = this.getSecondsUntilMidnight();
    await this.cache.set(key, count + 1, ttl);
  }

  /**
   * Get today's date key (YYYY-MM-DD)
   */
  private getTodayKey(): string {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }

  /**
   * Get seconds until midnight
   */
  private getSecondsUntilMidnight(): number {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    return Math.floor((midnight.getTime() - now.getTime()) / 1000);
  }

  /**
   * Verify phone number with OTP
   */
  async sendVerificationCode(phoneNumber: string, code: string): Promise<void> {
    const message = `Your Social Flow verification code is: ${code}. Valid for 10 minutes.`;
    
    await this.send({
      phoneNumber,
      message,
    });
  }

  /**
   * Send security alert
   */
  async sendSecurityAlert(phoneNumber: string, alertType: string): Promise<void> {
    const message = `Security Alert: ${alertType}. If this wasn't you, please secure your account immediately.`;
    
    await this.send({
      phoneNumber,
      message,
    });
  }
}
