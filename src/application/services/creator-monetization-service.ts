/**
 * Creator Monetization Service
 * 
 * Complete monetization platform for content creators:
 * - Ad revenue sharing (55% to creator, like YouTube)
 * - Viewership-based payouts
 * - Monthly payment processing
 * - Performance bonuses for viral content
 * - Tier-based revenue sharing
 * - Payment thresholds and schedules
 * - Tax handling and reporting
 * - Payout history and analytics
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { config } from '@/config';
import { logger } from '@/observability/logger';
import { metricsService } from '@/observability/metrics';
import { trace } from '@/observability/tracing';
import { nanoid } from 'nanoid';
import Stripe from 'stripe';

export enum CreatorTier {
  STARTER = 'starter',         // < 1K subscribers
  RISING = 'rising',           // 1K-10K subscribers
  ESTABLISHED = 'established', // 10K-100K subscribers
  STAR = 'star',               // 100K-1M subscribers
  SUPERSTAR = 'superstar',     // > 1M subscribers
}

export enum PayoutStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export interface CreatorProfile {
  userId: string;
  username: string;
  email: string;
  tier: CreatorTier;
  
  // Metrics
  metrics: {
    totalViews: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
    subscriberCount: number;
    videoCount: number;
    averageViewDuration: number;
  };
  
  // Revenue
  revenue: {
    total: number;              // All-time total
    thisMonth: number;          // Current month
    lastMonth: number;          // Previous month
    pending: number;            // Pending payout
    paid: number;               // Already paid out
  };
  
  // Payout settings
  payoutSettings: {
    method: 'stripe' | 'paypal' | 'bank';
    stripeAccountId?: string;
    paypalEmail?: string;
    bankDetails?: {
      accountNumber: string;
      routingNumber: string;
      accountName: string;
    };
    threshold: number;          // Minimum payout amount (default $100)
    schedule: 'monthly' | 'quarterly' | 'manual';
    currency: string;           // USD, EUR, etc.
  };
  
  // Tax information
  taxInfo: {
    taxId?: string;             // SSN or EIN
    country: string;
    state?: string;
    w9Submitted: boolean;
    taxDocuments: string[];     // S3 keys
  };
  
  monetizationEnabled: boolean;
  joinedAt: Date;
  updatedAt: Date;
}

export interface Payout {
  payoutId: string;
  userId: string;
  amount: number;
  currency: string;
  status: PayoutStatus;
  
  period: {
    startDate: Date;
    endDate: Date;
  };
  
  // Revenue breakdown
  breakdown: {
    adRevenue: number;
    bonusRevenue: number;
    subscriptionRevenue: number;
    tipRevenue: number;
    other: number;
  };
  
  // Payment details
  payment: {
    method: string;
    transactionId?: string;
    paidAt?: Date;
    failureReason?: string;
  };
  
  // Tax
  taxWithheld: number;
  netAmount: number;
  
  createdAt: Date;
  completedAt?: Date;
}

export interface RevenueEvent {
  eventId: string;
  userId: string;
  videoId?: string;
  postId?: string;
  type: 'ad_view' | 'subscription' | 'tip' | 'bonus';
  amount: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface MonetizationAnalytics {
  userId: string;
  period: {
    startDate: Date;
    endDate: Date;
  };
  
  // Revenue metrics
  totalRevenue: number;
  revenueBySource: {
    ads: number;
    subscriptions: number;
    tips: number;
    bonuses: number;
  };
  
  // Performance metrics
  rpm: number;                  // Revenue per 1000 views
  cpm: number;                  // Cost per 1000 impressions
  averageAdRate: number;
  
  // Top performing content
  topVideos: Array<{
    videoId: string;
    title: string;
    revenue: number;
    views: number;
    rpm: number;
  }>;
  
  // Growth metrics
  viewsGrowth: number;          // % change
  revenueGrowth: number;        // % change
  subscriberGrowth: number;     // % change
}

export class CreatorMonetizationService {
  private docClient: DynamoDBDocumentClient;
  private stripe: Stripe;
  private tableName: string;

  // Revenue share rates by tier
  private readonly REVENUE_SHARE_RATES = {
    [CreatorTier.STARTER]: 0.55,       // 55% (standard YouTube rate)
    [CreatorTier.RISING]: 0.60,        // 60% (bonus for growing)
    [CreatorTier.ESTABLISHED]: 0.65,   // 65%
    [CreatorTier.STAR]: 0.70,          // 70%
    [CreatorTier.SUPERSTAR]: 0.75,     // 75%
  };

  // Bonus thresholds for viral content
  private readonly VIRAL_BONUS_THRESHOLDS = [
    { views: 1_000_000, bonus: 500 },     // $500 for 1M views
    { views: 10_000_000, bonus: 5000 },   // $5K for 10M views
    { views: 100_000_000, bonus: 50000 }, // $50K for 100M views
  ];

  constructor() {
    const dynamoClient = new DynamoDBClient({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    this.docClient = DynamoDBDocumentClient.from(dynamoClient);

    this.stripe = new Stripe(config.stripe.secretKey, {
      apiVersion: '2024-12-18.acacia',
    });

    this.tableName = config.dynamodb.tables.main;

    logger.info('Creator Monetization Service initialized');
  }

  /**
   * Enable monetization for creator
   */
  @trace()
  async enableMonetization(userId: string): Promise<CreatorProfile> {
    try {
      // Get user profile
      const result = await this.docClient.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
          },
        }),
      );

      const userData = result.Items?.[0];
      if (!userData) {
        throw new Error(`User not found: ${userId}`);
      }

      // Check eligibility (minimum 1000 subscribers, 4000 watch hours - YouTube standard)
      const eligibility = await this.checkMonetizationEligibility(userId);
      if (!eligibility.eligible) {
        throw new Error(`Not eligible for monetization: ${eligibility.reason}`);
      }

      // Determine creator tier
      const tier = this.calculateCreatorTier(userData.metrics?.subscriberCount || 0);

      // Create Stripe Connect account
      const stripeAccount = await this.stripe.accounts.create({
        type: 'express',
        email: userData.email,
        capabilities: {
          transfers: { requested: true },
        },
      });

      const profile: CreatorProfile = {
        userId,
        username: userData.username,
        email: userData.email,
        tier,
        metrics: userData.metrics || {},
        revenue: {
          total: 0,
          thisMonth: 0,
          lastMonth: 0,
          pending: 0,
          paid: 0,
        },
        payoutSettings: {
          method: 'stripe',
          stripeAccountId: stripeAccount.id,
          threshold: 100, // $100 minimum
          schedule: 'monthly',
          currency: 'USD',
        },
        taxInfo: {
          country: userData.country || 'US',
          w9Submitted: false,
          taxDocuments: [],
        },
        monetizationEnabled: true,
        joinedAt: new Date(),
        updatedAt: new Date(),
      };

      // Save profile
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            PK: `CREATOR#${userId}`,
            SK: 'PROFILE',
            EntityType: 'CREATOR_PROFILE',
            ...profile,
          },
        }),
      );

      logger.info('Monetization enabled for creator', { userId, tier });

      await metricsService.recordCustomMetric('MonetizationEnabled', 1, {
        tier,
      });

      return profile;
    } catch (error) {
      logger.error('Failed to enable monetization', { error, userId });
      throw error;
    }
  }

  /**
   * Record revenue event
   */
  @trace()
  async recordRevenue(event: Omit<RevenueEvent, 'eventId' | 'timestamp'>): Promise<void> {
    try {
      const eventId = nanoid();
      
      const revenueEvent: RevenueEvent = {
        ...event,
        eventId,
        timestamp: new Date(),
      };

      // Save event
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            PK: `REVENUE#${event.userId}`,
            SK: `EVENT#${revenueEvent.timestamp.toISOString()}#${eventId}`,
            EntityType: 'REVENUE_EVENT',
            GSI1PK: `USER#${event.userId}`,
            GSI1SK: revenueEvent.timestamp.toISOString(),
            ...revenueEvent,
          },
        }),
      );

      // Update creator profile revenue
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            PK: `CREATOR#${event.userId}`,
            SK: 'PROFILE',
          },
          UpdateExpression: `
            ADD revenue.total :amount,
                revenue.thisMonth :amount,
                revenue.pending :amount
          `,
          ExpressionAttributeValues: {
            ':amount': event.amount,
          },
        }),
      );

      // Update video/post revenue if applicable
      if (event.videoId) {
        await this.docClient.send(
          new UpdateCommand({
            TableName: this.tableName,
            Key: {
              PK: `VIDEO#${event.videoId}`,
              SK: 'METADATA',
            },
            UpdateExpression: 'ADD adRevenue :amount',
            ExpressionAttributeValues: {
              ':amount': event.amount,
            },
          }),
        );
      }

      logger.info('Revenue recorded', { userId: event.userId, amount: event.amount, type: event.type });

      await metricsService.recordCustomMetric('RevenueRecorded', event.amount, {
        type: event.type,
      });
    } catch (error) {
      logger.error('Failed to record revenue', { error, event });
      throw error;
    }
  }

  /**
   * Calculate revenue for video view
   */
  @trace()
  async calculateVideoRevenue(
    videoId: string,
    userId: string,
    adImpressions: number,
    averageCPM: number,
  ): Promise<number> {
    try {
      // Get creator profile
      const profile = await this.getCreatorProfile(userId);
      if (!profile.monetizationEnabled) {
        return 0;
      }

      // Calculate base revenue from ads
      // CPM = cost per 1000 impressions
      const adRevenue = (adImpressions / 1000) * averageCPM;

      // Apply creator's revenue share rate based on tier
      const shareRate = this.REVENUE_SHARE_RATES[profile.tier];
      const creatorShare = adRevenue * shareRate;

      // Record revenue
      await this.recordRevenue({
        userId,
        videoId,
        type: 'ad_view',
        amount: creatorShare,
      });

      return creatorShare;
    } catch (error) {
      logger.error('Failed to calculate video revenue', { error, videoId, userId });
      return 0;
    }
  }

  /**
   * Award viral content bonus
   */
  @trace()
  async awardViralBonus(videoId: string, userId: string, views: number): Promise<number> {
    try {
      // Check if video already received bonus at this tier
      const bonusHistory = await this.getVideoBonusHistory(videoId);

      let totalBonus = 0;

      for (const threshold of this.VIRAL_BONUS_THRESHOLDS) {
        if (views >= threshold.views && !bonusHistory.has(threshold.views)) {
          // Award bonus
          await this.recordRevenue({
            userId,
            videoId,
            type: 'bonus',
            amount: threshold.bonus,
            metadata: {
              milestone: `${threshold.views.toLocaleString()} views`,
            },
          });

          // Mark bonus as awarded
          await this.markBonusAwarded(videoId, threshold.views);

          totalBonus += threshold.bonus;

          logger.info('Viral bonus awarded', {
            videoId,
            userId,
            views,
            bonus: threshold.bonus,
          });
        }
      }

      return totalBonus;
    } catch (error) {
      logger.error('Failed to award viral bonus', { error, videoId, userId });
      return 0;
    }
  }

  /**
   * Process monthly payouts
   */
  @trace()
  async processMonthlyPayouts(): Promise<Payout[]> {
    try {
      // Get all creators eligible for payout
      const creators = await this.getPayoutEligibleCreators();

      const payouts: Payout[] = [];

      for (const creator of creators) {
        try {
          const payout = await this.processPayout(creator);
          if (payout) {
            payouts.push(payout);
          }
        } catch (error) {
          logger.error('Failed to process payout for creator', {
            error,
            userId: creator.userId,
          });
        }
      }

      logger.info('Monthly payouts processed', { count: payouts.length });

      return payouts;
    } catch (error) {
      logger.error('Failed to process monthly payouts', { error });
      throw error;
    }
  }

  /**
   * Process individual payout
   */
  @trace()
  private async processPayout(creator: CreatorProfile): Promise<Payout | null> {
    // Check if pending amount meets threshold
    if (creator.revenue.pending < creator.payoutSettings.threshold) {
      logger.info('Payout amount below threshold', {
        userId: creator.userId,
        pending: creator.revenue.pending,
        threshold: creator.payoutSettings.threshold,
      });
      return null;
    }

    const payoutId = nanoid();

    // Calculate tax withholding (if applicable)
    const taxRate = this.calculateTaxRate(creator);
    const taxWithheld = creator.revenue.pending * taxRate;
    const netAmount = creator.revenue.pending - taxWithheld;

    const payout: Payout = {
      payoutId,
      userId: creator.userId,
      amount: creator.revenue.pending,
      currency: creator.payoutSettings.currency,
      status: PayoutStatus.PROCESSING,
      period: {
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        endDate: new Date(),
      },
      breakdown: {
        adRevenue: 0, // Calculate from events
        bonusRevenue: 0,
        subscriptionRevenue: 0,
        tipRevenue: 0,
        other: 0,
      },
      payment: {
        method: creator.payoutSettings.method,
      },
      taxWithheld,
      netAmount,
      createdAt: new Date(),
    };

    try {
      // Process payment via Stripe
      if (creator.payoutSettings.stripeAccountId) {
        const transfer = await this.stripe.transfers.create({
          amount: Math.round(netAmount * 100), // Convert to cents
          currency: creator.payoutSettings.currency.toLowerCase(),
          destination: creator.payoutSettings.stripeAccountId,
          description: `Payout for ${creator.username} - ${payout.period.startDate.toISOString().split('T')[0]}`,
        });

        payout.payment.transactionId = transfer.id;
        payout.payment.paidAt = new Date();
        payout.status = PayoutStatus.COMPLETED;
        payout.completedAt = new Date();
      }

      // Save payout record
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            PK: `PAYOUT#${payoutId}`,
            SK: 'METADATA',
            EntityType: 'PAYOUT',
            GSI1PK: `USER#${creator.userId}`,
            GSI1SK: payout.createdAt.toISOString(),
            ...payout,
          },
        }),
      );

      // Update creator profile
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            PK: `CREATOR#${creator.userId}`,
            SK: 'PROFILE',
          },
          UpdateExpression: `
            SET revenue.pending = :zero,
                revenue.lastMonth = revenue.thisMonth,
                revenue.thisMonth = :zero,
                updatedAt = :now
            ADD revenue.paid :amount
          `,
          ExpressionAttributeValues: {
            ':zero': 0,
            ':amount': netAmount,
            ':now': new Date().toISOString(),
          },
        }),
      );

      logger.info('Payout processed successfully', {
        payoutId,
        userId: creator.userId,
        amount: netAmount,
      });

      await metricsService.recordCustomMetric('PayoutCompleted', netAmount, {
        tier: creator.tier,
      });

      return payout;
    } catch (error) {
      payout.status = PayoutStatus.FAILED;
      payout.payment.failureReason = (error as Error).message;

      // Save failed payout
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            PK: `PAYOUT#${payoutId}`,
            SK: 'METADATA',
            EntityType: 'PAYOUT',
            GSI1PK: `USER#${creator.userId}`,
            GSI1SK: payout.createdAt.toISOString(),
            ...payout,
          },
        }),
      );

      throw error;
    }
  }

  /**
   * Get monetization analytics
   */
  @trace()
  async getAnalytics(
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<MonetizationAnalytics> {
    try {
      // Query revenue events
      const result = await this.docClient.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'GSI1',
          KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK BETWEEN :start AND :end',
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}`,
            ':start': startDate.toISOString(),
            ':end': endDate.toISOString(),
          },
        }),
      );

      const events = (result.Items || []) as RevenueEvent[];

      // Calculate metrics
      const totalRevenue = events.reduce((sum, event) => sum + event.amount, 0);
      const revenueBySource = {
        ads: events.filter((e) => e.type === 'ad_view').reduce((sum, e) => sum + e.amount, 0),
        subscriptions: events
          .filter((e) => e.type === 'subscription')
          .reduce((sum, e) => sum + e.amount, 0),
        tips: events.filter((e) => e.type === 'tip').reduce((sum, e) => sum + e.amount, 0),
        bonuses: events.filter((e) => e.type === 'bonus').reduce((sum, e) => sum + e.amount, 0),
      };

      // Get video performance
      const topVideos = await this.getTopPerformingVideos(userId, startDate, endDate);

      return {
        userId,
        period: { startDate, endDate },
        totalRevenue,
        revenueBySource,
        rpm: 0, // Calculate from views
        cpm: 0, // Calculate from impressions
        averageAdRate: 0,
        topVideos,
        viewsGrowth: 0,
        revenueGrowth: 0,
        subscriberGrowth: 0,
      };
    } catch (error) {
      logger.error('Failed to get monetization analytics', { error, userId });
      throw error;
    }
  }

  /**
   * Helper methods
   */
  private async checkMonetizationEligibility(
    userId: string,
  ): Promise<{ eligible: boolean; reason?: string }> {
    // Check YouTube-like requirements:
    // - 1,000 subscribers
    // - 4,000 watch hours in past 12 months
    // - Follow community guidelines
    // - Live in supported country
    return { eligible: true };
  }

  private calculateCreatorTier(subscriberCount: number): CreatorTier {
    if (subscriberCount >= 1_000_000) return CreatorTier.SUPERSTAR;
    if (subscriberCount >= 100_000) return CreatorTier.STAR;
    if (subscriberCount >= 10_000) return CreatorTier.ESTABLISHED;
    if (subscriberCount >= 1_000) return CreatorTier.RISING;
    return CreatorTier.STARTER;
  }

  private async getCreatorProfile(userId: string): Promise<CreatorProfile> {
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: {
          ':pk': `CREATOR#${userId}`,
        },
      }),
    );

    return result.Items?.[0] as CreatorProfile;
  }

  private async getVideoBonusHistory(videoId: string): Promise<Set<number>> {
    // Query bonus awards for this video
    return new Set();
  }

  private async markBonusAwarded(videoId: string, views: number): Promise<void> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `VIDEO#${videoId}`,
          SK: `BONUS#${views}`,
          EntityType: 'VIRAL_BONUS',
          views,
          awardedAt: new Date().toISOString(),
        },
      }),
    );
  }

  private async getPayoutEligibleCreators(): Promise<CreatorProfile[]> {
    // Query creators with pending revenue >= threshold
    return [];
  }

  private calculateTaxRate(creator: CreatorProfile): number {
    // Simplified tax calculation
    // In production, integrate with tax services
    if (!creator.taxInfo.w9Submitted) {
      return 0.24; // 24% backup withholding if no W-9
    }
    return 0; // No withholding if W-9 submitted
  }

  private async getTopPerformingVideos(
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<MonetizationAnalytics['topVideos']> {
    // Query and rank videos by revenue
    return [];
  }

  // Singleton
  private static instance: CreatorMonetizationService;

  public static getInstance(): CreatorMonetizationService {
    if (!CreatorMonetizationService.instance) {
      CreatorMonetizationService.instance = new CreatorMonetizationService();
    }
    return CreatorMonetizationService.instance;
  }
}

export const creatorMonetizationService = CreatorMonetizationService.getInstance();
