/**
 * Advertisement Service
 * 
 * Complete ad platform with:
 * - Pre-roll video ads (7 seconds before content)
 * - Targeted advertising based on demographics, location, behavior
 * - Ad campaign management
 * - Real-time bidding system
 * - Ad performance tracking
 * - Revenue distribution to creators
 * - Ad creation and approval workflow
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { config } from '@/config';
import { logger } from '@/observability/logger';
import { metricsService } from '@/observability/metrics';
import { trace } from '@/observability/tracing';
import { nanoid } from 'nanoid';
import { rekognitionService } from '@/ai/services/rekognition-service';
import { comprehendService } from '@/ai/services/comprehend-service';

export enum AdType {
  PRE_ROLL = 'pre_roll',        // Before video starts
  MID_ROLL = 'mid_roll',        // During video
  POST_ROLL = 'post_roll',      // After video ends
  BANNER = 'banner',            // Display banner
  OVERLAY = 'overlay',          // Semi-transparent overlay
  SPONSORED_POST = 'sponsored', // Sponsored social post
}

export enum AdStatus {
  DRAFT = 'draft',
  PENDING_REVIEW = 'pending_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  ACTIVE = 'active',
  PAUSED = 'paused',
  COMPLETED = 'completed',
}

export interface AdTargeting {
  demographics: {
    ageMin?: number;
    ageMax?: number;
    gender?: string[];        // ['male', 'female', 'other', 'all']
    languages?: string[];
  };
  geographic: {
    countries?: string[];
    regions?: string[];
    cities?: string[];
    radius?: number;          // Miles from location
  };
  interests: string[];        // User interests
  categories: string[];       // Content categories
  keywords: string[];         // Keyword targeting
  behavior: {
    watchHistory?: string[];  // Similar to these videos
    searchHistory?: string[];
    engagementLevel?: 'low' | 'medium' | 'high';
  };
  devices?: string[];         // ['mobile', 'desktop', 'tablet', 'tv']
  timeOfDay?: {
    start: number;            // Hour 0-23
    end: number;
  };
  daysOfWeek?: number[];      // 0-6 (Sunday-Saturday)
}

export interface AdCampaign {
  campaignId: string;
  advertiserId: string;
  advertiserName: string;
  name: string;
  description: string;
  type: AdType;
  status: AdStatus;
  
  // Ad content
  videoUrl?: string;          // For video ads
  videoS3Key?: string;
  videoDuration: number;      // Seconds
  thumbnailUrl: string;
  clickThroughUrl: string;
  
  // Targeting
  targeting: AdTargeting;
  
  // Budget and bidding
  budget: {
    total: number;            // Total budget USD
    daily: number;            // Daily cap USD
    spent: number;            // Amount spent so far
    bidAmount: number;        // Cost per view (CPV) or cost per click (CPC)
    bidStrategy: 'cpv' | 'cpc' | 'cpm'; // CPV, CPC, or CPM (cost per thousand impressions)
  };
  
  // Schedule
  schedule: {
    startDate: Date;
    endDate: Date;
    timezone: string;
  };
  
  // Performance metrics
  metrics: {
    impressions: number;      // Times shown
    views: number;            // Times watched
    clicks: number;           // Times clicked
    conversions: number;      // Desired actions taken
    spend: number;            // Total spend
    ctr: number;              // Click-through rate
    viewRate: number;         // View rate (watched/shown)
    conversionRate: number;
  };
  
  // Moderation
  moderationStatus: 'pending' | 'approved' | 'rejected';
  moderationNotes?: string;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface AdImpression {
  impressionId: string;
  campaignId: string;
  advertiserId: string;
  userId: string;
  videoId: string;
  timestamp: Date;
  
  // Context
  context: {
    device: string;
    location: {
      country: string;
      region: string;
      city: string;
    };
    videoCategory: string;
    adPosition: AdType;
  };
  
  // Engagement
  watched: boolean;           // Did user watch the ad?
  watchDuration: number;      // Seconds watched
  skipped: boolean;           // Did user skip (if skippable)?
  clicked: boolean;           // Did user click?
  converted: boolean;         // Did user convert?
  
  // Bidding
  bidAmount: number;
  paidAmount: number;         // Actual amount charged
  
  // Revenue share
  creatorRevenue: number;     // Revenue to video creator
  platformRevenue: number;    // Revenue to platform
}

export interface AdCreationRequest {
  advertiserId: string;
  name: string;
  description: string;
  type: AdType;
  videoFile?: Buffer;
  thumbnailFile?: Buffer;
  clickThroughUrl: string;
  targeting: AdTargeting;
  budget: AdCampaign['budget'];
  schedule: AdCampaign['schedule'];
}

export interface AdTargetingScore {
  score: number;              // 0-1
  breakdown: {
    demographicMatch: number;
    geographicMatch: number;
    interestMatch: number;
    behaviorMatch: number;
    contextMatch: number;
  };
}

export class AdvertisementService {
  private docClient: DynamoDBDocumentClient;
  private s3Client: S3Client;
  private tableName: string;

  constructor() {
    const dynamoClient = new DynamoDBClient({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    this.docClient = DynamoDBDocumentClient.from(dynamoClient);

    this.s3Client = new S3Client({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    this.tableName = config.dynamodb.tables.main;

    logger.info('Advertisement Service initialized');
  }

  /**
   * Create new ad campaign
   */
  @trace()
  async createCampaign(request: AdCreationRequest): Promise<AdCampaign> {
    const campaignId = `campaign-${nanoid()}`;

    try {
      let videoUrl = '';
      let videoS3Key = '';
      let thumbnailUrl = '';

      // Upload video to S3 if provided
      if (request.videoFile) {
        videoS3Key = `ads/${campaignId}/video.mp4`;
        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: config.aws.s3.buckets.media,
            Key: videoS3Key,
            Body: request.videoFile,
            ContentType: 'video/mp4',
          }),
        );
        videoUrl = `https://${config.aws.s3.buckets.media}.s3.amazonaws.com/${videoS3Key}`;
      }

      // Upload thumbnail
      if (request.thumbnailFile) {
        const thumbnailS3Key = `ads/${campaignId}/thumbnail.jpg`;
        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: config.aws.s3.buckets.media,
            Key: thumbnailS3Key,
            Body: request.thumbnailFile,
            ContentType: 'image/jpeg',
          }),
        );
        thumbnailUrl = `https://${config.aws.s3.buckets.media}.s3.amazonaws.com/${thumbnailS3Key}`;
      }

      // Moderate ad content
      const moderationResult = await this.moderateAd(videoS3Key, request.clickThroughUrl);

      const campaign: AdCampaign = {
        campaignId,
        advertiserId: request.advertiserId,
        advertiserName: '', // Fetch from user profile
        name: request.name,
        description: request.description,
        type: request.type,
        status: AdStatus.PENDING_REVIEW,
        videoUrl,
        videoS3Key,
        videoDuration: 7, // Standard 7-second pre-roll
        thumbnailUrl,
        clickThroughUrl: request.clickThroughUrl,
        targeting: request.targeting,
        budget: {
          ...request.budget,
          spent: 0,
        },
        schedule: request.schedule,
        metrics: {
          impressions: 0,
          views: 0,
          clicks: 0,
          conversions: 0,
          spend: 0,
          ctr: 0,
          viewRate: 0,
          conversionRate: 0,
        },
        moderationStatus: moderationResult.isApproved ? 'approved' : 'pending',
        moderationNotes: moderationResult.notes,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Save to DynamoDB
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            PK: `CAMPAIGN#${campaignId}`,
            SK: 'METADATA',
            EntityType: 'AD_CAMPAIGN',
            ...campaign,
          },
        }),
      );

      // Create index for advertiser
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            PK: `ADVERTISER#${request.advertiserId}`,
            SK: `CAMPAIGN#${campaignId}`,
            GSI1PK: 'CAMPAIGNS',
            GSI1SK: campaign.createdAt.toISOString(),
            campaignId,
            name: campaign.name,
            status: campaign.status,
          },
        }),
      );

      logger.info('Ad campaign created', { campaignId, advertiserId: request.advertiserId });

      await metricsService.recordCustomMetric('AdCampaignCreated', 1, {
        type: request.type,
      });

      return campaign;
    } catch (error) {
      logger.error('Failed to create ad campaign', { error, request });
      throw error;
    }
  }

  /**
   * Get pre-roll ad for video
   * Returns best matching ad based on targeting and bidding
   */
  @trace()
  async getPreRollAd(
    videoId: string,
    userId: string,
  ): Promise<{
    campaign: AdCampaign;
    impressionId: string;
  } | null> {
    try {
      // Get user profile for targeting
      const userProfile = await this.getUserProfile(userId);

      // Get video metadata
      const videoMetadata = await this.getVideoMetadata(videoId);

      // Query active campaigns
      const activeCampaigns = await this.getActiveCampaigns();

      // Score and rank campaigns
      const scoredCampaigns = activeCampaigns
        .map((campaign) => ({
          campaign,
          score: this.calculateTargetingScore(campaign, userProfile, videoMetadata),
        }))
        .filter((item) => item.score.score > 0.3) // Minimum 30% match
        .sort((a, b) => {
          // Sort by bid amount * targeting score (expected value)
          const aValue = a.campaign.budget.bidAmount * a.score.score;
          const bValue = b.campaign.budget.bidAmount * b.score.score;
          return bValue - aValue;
        });

      if (scoredCampaigns.length === 0) {
        logger.info('No matching ads found', { videoId, userId });
        return null;
      }

      // Select winning ad
      const winner = scoredCampaigns[0]!;

      // Create impression record
      const impressionId = await this.recordImpression(
        winner.campaign,
        userId,
        videoId,
        userProfile,
        videoMetadata,
      );

      logger.info('Pre-roll ad selected', {
        campaignId: winner.campaign.campaignId,
        impressionId,
        targetingScore: winner.score.score,
      });

      return {
        campaign: winner.campaign,
        impressionId,
      };
    } catch (error) {
      logger.error('Failed to get pre-roll ad', { error, videoId, userId });
      return null;
    }
  }

  /**
   * Record ad impression
   */
  @trace()
  private async recordImpression(
    campaign: AdCampaign,
    userId: string,
    videoId: string,
    userProfile: any,
    videoMetadata: any,
  ): Promise<string> {
    const impressionId = nanoid();

    const impression: AdImpression = {
      impressionId,
      campaignId: campaign.campaignId,
      advertiserId: campaign.advertiserId,
      userId,
      videoId,
      timestamp: new Date(),
      context: {
        device: userProfile.device || 'desktop',
        location: userProfile.location || {},
        videoCategory: videoMetadata.category || 'unknown',
        adPosition: AdType.PRE_ROLL,
      },
      watched: false,
      watchDuration: 0,
      skipped: false,
      clicked: false,
      converted: false,
      bidAmount: campaign.budget.bidAmount,
      paidAmount: 0,
      creatorRevenue: 0,
      platformRevenue: 0,
    };

    // Save impression
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `IMPRESSION#${impressionId}`,
          SK: 'METADATA',
          EntityType: 'AD_IMPRESSION',
          GSI1PK: `CAMPAIGN#${campaign.campaignId}`,
          GSI1SK: impression.timestamp.toISOString(),
          GSI2PK: `USER#${userId}`,
          GSI2SK: impression.timestamp.toISOString(),
          ...impression,
        },
      }),
    );

    // Update campaign impressions
    await this.docClient.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          PK: `CAMPAIGN#${campaign.campaignId}`,
          SK: 'METADATA',
        },
        UpdateExpression: 'ADD metrics.impressions :inc',
        ExpressionAttributeValues: {
          ':inc': 1,
        },
      }),
    );

    return impressionId;
  }

  /**
   * Record ad engagement (watch, click, conversion)
   */
  @trace()
  async recordAdEngagement(
    impressionId: string,
    engagement: {
      watched?: boolean;
      watchDuration?: number;
      skipped?: boolean;
      clicked?: boolean;
      converted?: boolean;
    },
  ): Promise<void> {
    try {
      // Get impression
      const result = await this.docClient.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: {
            ':pk': `IMPRESSION#${impressionId}`,
          },
        }),
      );

      const impression = result.Items?.[0] as AdImpression;
      if (!impression) {
        throw new Error(`Impression not found: ${impressionId}`);
      }

      // Calculate charge based on engagement
      let paidAmount = 0;
      const campaign = await this.getCampaign(impression.campaignId);

      if (engagement.watched && campaign.budget.bidStrategy === 'cpv') {
        paidAmount = campaign.budget.bidAmount;
      } else if (engagement.clicked && campaign.budget.bidStrategy === 'cpc') {
        paidAmount = campaign.budget.bidAmount;
      } else if (campaign.budget.bidStrategy === 'cpm') {
        paidAmount = campaign.budget.bidAmount / 1000;
      }

      // Revenue split: 55% to creator, 45% to platform (like YouTube)
      const creatorRevenue = paidAmount * 0.55;
      const platformRevenue = paidAmount * 0.45;

      // Update impression
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            PK: `IMPRESSION#${impressionId}`,
            SK: 'METADATA',
          },
          UpdateExpression: `SET 
            watched = :watched,
            watchDuration = :watchDuration,
            skipped = :skipped,
            clicked = :clicked,
            converted = :converted,
            paidAmount = :paidAmount,
            creatorRevenue = :creatorRevenue,
            platformRevenue = :platformRevenue
          `,
          ExpressionAttributeValues: {
            ':watched': engagement.watched || false,
            ':watchDuration': engagement.watchDuration || 0,
            ':skipped': engagement.skipped || false,
            ':clicked': engagement.clicked || false,
            ':converted': engagement.converted || false,
            ':paidAmount': paidAmount,
            ':creatorRevenue': creatorRevenue,
            ':platformRevenue': platformRevenue,
          },
        }),
      );

      // Update campaign metrics
      const updates: string[] = [];
      const values: Record<string, any> = { ':spend': paidAmount };

      if (engagement.watched) {
        updates.push('metrics.#views :incViews');
        values[':incViews'] = 1;
      }
      if (engagement.clicked) {
        updates.push('metrics.clicks :incClicks');
        values[':incClicks'] = 1;
      }
      if (engagement.converted) {
        updates.push('metrics.conversions :incConversions');
        values[':incConversions'] = 1;
      }

      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            PK: `CAMPAIGN#${impression.campaignId}`,
            SK: 'METADATA',
          },
          UpdateExpression: `ADD metrics.spend :spend, budget.spent :spend ${
            updates.length > 0 ? ', ' + updates.join(', ') : ''
          }`,
          ExpressionAttributeNames: engagement.watched ? { '#views': 'views' } : undefined,
          ExpressionAttributeValues: values,
        }),
      );

      // Credit creator revenue
      if (creatorRevenue > 0) {
        await this.creditCreatorRevenue(impression.videoId, creatorRevenue);
      }

      logger.info('Ad engagement recorded', {
        impressionId,
        engagement,
        paidAmount,
        creatorRevenue,
      });

      await metricsService.recordCustomMetric('AdEngagement', 1, {
        type: engagement.watched ? 'view' : engagement.clicked ? 'click' : 'impression',
      });
    } catch (error) {
      logger.error('Failed to record ad engagement', { error, impressionId });
      throw error;
    }
  }

  /**
   * Calculate targeting score
   */
  private calculateTargetingScore(
    campaign: AdCampaign,
    userProfile: any,
    videoMetadata: any,
  ): AdTargetingScore {
    let demographicMatch = 0;
    let geographicMatch = 0;
    let interestMatch = 0;
    let behaviorMatch = 0;
    let contextMatch = 0;

    const targeting = campaign.targeting;

    // Demographic matching
    if (targeting.demographics) {
      if (
        targeting.demographics.ageMin &&
        targeting.demographics.ageMax &&
        userProfile.age >= targeting.demographics.ageMin &&
        userProfile.age <= targeting.demographics.ageMax
      ) {
        demographicMatch += 0.5;
      }

      if (
        targeting.demographics.gender &&
        (targeting.demographics.gender.includes(userProfile.gender) ||
          targeting.demographics.gender.includes('all'))
      ) {
        demographicMatch += 0.5;
      }
    }

    // Geographic matching
    if (targeting.geographic) {
      if (
        targeting.geographic.countries &&
        targeting.geographic.countries.includes(userProfile.location?.country)
      ) {
        geographicMatch += 0.4;
      }

      if (
        targeting.geographic.regions &&
        targeting.geographic.regions.includes(userProfile.location?.region)
      ) {
        geographicMatch += 0.3;
      }

      if (
        targeting.geographic.cities &&
        targeting.geographic.cities.includes(userProfile.location?.city)
      ) {
        geographicMatch += 0.3;
      }
    }

    // Interest matching
    if (targeting.interests && userProfile.interests) {
      const matchedInterests = targeting.interests.filter((interest: string) =>
        userProfile.interests.includes(interest),
      );
      interestMatch = Math.min(matchedInterests.length / targeting.interests.length, 1.0);
    }

    // Category matching (context)
    if (targeting.categories && targeting.categories.includes(videoMetadata.category)) {
      contextMatch = 1.0;
    }

    // Weighted total score
    const score =
      demographicMatch * 0.25 +
      geographicMatch * 0.20 +
      interestMatch * 0.30 +
      behaviorMatch * 0.15 +
      contextMatch * 0.10;

    return {
      score: Math.min(score, 1.0),
      breakdown: {
        demographicMatch,
        geographicMatch,
        interestMatch,
        behaviorMatch,
        contextMatch,
      },
    };
  }

  /**
   * Moderate ad content
   */
  private async moderateAd(
    videoS3Key: string,
    url: string,
  ): Promise<{ isApproved: boolean; notes: string }> {
    try {
      // Check video content
      if (videoS3Key) {
        const moderationResult = await rekognitionService.moderateContent(videoS3Key);
        if (moderationResult.isInappropriate) {
          return {
            isApproved: false,
            notes: `Inappropriate content detected: ${moderationResult.categories.join(', ')}`,
          };
        }
      }

      // Check URL
      const urlAnalysis = await comprehendService.analyzeSentiment(url);
      if (urlAnalysis.sentiment === 'NEGATIVE') {
        return {
          isApproved: false,
          notes: 'Suspicious URL detected',
        };
      }

      return {
        isApproved: true,
        notes: 'Automatically approved',
      };
    } catch (error) {
      logger.error('Ad moderation failed', { error });
      return {
        isApproved: false,
        notes: 'Moderation failed - manual review required',
      };
    }
  }

  /**
   * Credit revenue to video creator
   */
  private async creditCreatorRevenue(videoId: string, amount: number): Promise<void> {
    await this.docClient.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          PK: `VIDEO#${videoId}`,
          SK: 'METADATA',
        },
        UpdateExpression: 'ADD adRevenue :amount',
        ExpressionAttributeValues: {
          ':amount': amount,
        },
      }),
    );
  }

  /**
   * Helper methods (to be implemented)
   */
  private async getUserProfile(userId: string): Promise<any> {
    // Fetch from user profile service
    return {};
  }

  private async getVideoMetadata(videoId: string): Promise<any> {
    // Fetch from video service
    return {};
  }

  private async getActiveCampaigns(): Promise<AdCampaign[]> {
    // Query active campaigns
    return [];
  }

  private async getCampaign(campaignId: string): Promise<AdCampaign> {
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: {
          ':pk': `CAMPAIGN#${campaignId}`,
        },
      }),
    );

    return result.Items?.[0] as AdCampaign;
  }

  // Singleton
  private static instance: AdvertisementService;

  public static getInstance(): AdvertisementService {
    if (!AdvertisementService.instance) {
      AdvertisementService.instance = new AdvertisementService();
    }
    return AdvertisementService.instance;
  }
}

export const advertisementService = AdvertisementService.getInstance();
