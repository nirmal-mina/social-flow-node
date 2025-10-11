// Jest globals available automatically; TypeScript may need minimal declarations for mock typing
// (no import needed in CommonJS/ts-jest environment)

// Unified config mock BEFORE imports: provide both legacy aws shape and fields used in code
const mockConfig = {
  aws: {
    region: 'us-east-1',
    accessKeyId: 'test',
    secretAccessKey: 'test',
    s3: { buckets: { media: 'media-bucket' } },
  },
  dynamodb: {
    tableMain: 'MainTable',
    tableTimelines: 'TimelinesTable',
    gsi1Name: 'GSI1',
    gsi2Name: 'GSI2',
    gsi3Name: 'GSI3',
    tables: { main: 'MainTable' }
  },
  region: 'us-east-1',
  logLevel: 'info',
  nodeEnv: 'test',
};
jest.mock('@config/index.js', () => ({ config: mockConfig }));
jest.mock('@config', () => ({ config: mockConfig }));
// AI service mocks now provided via moduleNameMapper to test/mocks/*
jest.mock('@observability/metrics', () => ({
  metricsService: { recordCustomMetric: jest.fn().mockResolvedValue(undefined) },
}));

// We'll dynamically import the advertisement service after mocks are established
let AdvertisementService: any;
let AdType: any;
let AdStatus: any;

// Helper to build a minimal AdCampaign-like targeting object
const baseTargeting = {
  demographics: { ageMin: 18, ageMax: 40, gender: ['all'] },
  geographic: { countries: ['US'], regions: ['CA'], cities: ['Los Angeles'] },
  interests: ['tech', 'gaming'],
  categories: ['technology'],
  keywords: [],
  behavior: {},
  devices: ['mobile'],
  timeOfDay: { start: 0, end: 23 },
  daysOfWeek: [1,2,3,4,5],
};

function buildCampaign(overrides: Partial<any> = {}) {
  const now = new Date();
  return {
    campaignId: 'camp1',
    advertiserId: 'adv1',
    advertiserName: 'Adv',
    name: 'Test',
    description: 'Desc',
    type: AdType.PRE_ROLL,
    status: AdStatus.ACTIVE,
    videoUrl: '',
    videoS3Key: '',
    videoDuration: 7,
    thumbnailUrl: '',
    clickThroughUrl: 'https://example.com',
    targeting: baseTargeting,
    budget: { total: 100, daily: 10, spent: 0, bidAmount: 2, bidStrategy: 'cpv' },
    schedule: { startDate: now, endDate: now, timezone: 'UTC' },
    metrics: { impressions: 0, views: 0, clicks: 0, conversions: 0, spend: 0, ctr: 0, viewRate: 0, conversionRate: 0 },
    moderationStatus: 'approved',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('AdvertisementService core behavior', () => {
  beforeAll(async () => {
    const mod = await import('../../../../src/application/services/advertisement-service');
    AdvertisementService = mod.AdvertisementService;
    AdType = mod.AdType;
    AdStatus = mod.AdStatus;
  });
  let service: any;
  let sends: any[];

  beforeEach(() => {
    service = new AdvertisementService();
    // Replace internal docClient & s3Client send with jest mock capturing commands
    sends = [];
    (service as any).docClient = { send: jest.fn(async (cmd: any) => { sends.push(cmd); return { Items: [] }; }) };
    (service as any).s3Client = { send: jest.fn(async (cmd: any) => { sends.push(cmd); return {}; }) };
  });

  it('createCampaign stores campaign and index entries and records metric', async () => {
    // Spy on private moderateAd to avoid deep AI paths
    const modSpy = jest.spyOn(service as any, 'moderateAd').mockResolvedValue({ isApproved: true, notes: 'ok' });
    const campaign = await service.createCampaign({
      advertiserId: 'adv1',
      name: 'My Ad',
      description: 'Great',
      type: AdType.PRE_ROLL,
      clickThroughUrl: 'https://example.com',
      targeting: baseTargeting,
      budget: { total: 100, daily: 10, spent: 0, bidAmount: 2, bidStrategy: 'cpv' },
      schedule: { startDate: new Date(), endDate: new Date(), timezone: 'UTC' },
    } as any); // cast to bypass file expectations for optional buffers
    expect(modSpy).toHaveBeenCalled();
    // Two PutCommand operations (campaign metadata + advertiser index)
    const putCount = sends.filter(c => c.constructor?.name === 'PutCommand' || c.input?.Item?.EntityType === 'AD_CAMPAIGN').length;
    expect(putCount).toBeGreaterThanOrEqual(2);
    const { metricsService: mockedMetrics } = require('@/observability/metrics');
    expect(mockedMetrics.recordCustomMetric).toHaveBeenCalledWith('AdCampaignCreated', 1, expect.objectContaining({ type: AdType.PRE_ROLL }));
    expect(campaign.status).toBe(AdStatus.PENDING_REVIEW);
  });

  it('calculateTargetingScore produces non-zero score with matching profile & video', () => {
    const campaign = buildCampaign();
    const userProfile = { age: 25, gender: 'male', location: { country: 'US', region: 'CA', city: 'Los Angeles' }, interests: ['tech','gaming'], device: 'mobile' };
    const videoMetadata = { category: 'technology' };
    const score = (service as any).calculateTargetingScore(campaign, userProfile, videoMetadata);
    expect(score.score).toBeGreaterThan(0);
    expect(score.breakdown.demographicMatch).toBeGreaterThan(0);
  });

  it('moderateAd returns approved when services approve', async () => {
  const { rekognitionService } = require('@/ai/services/rekognition-service');
    (rekognitionService.moderateContent as jest.Mock).mockResolvedValueOnce({ isInappropriate: false, categories: [] });
  const { comprehendService } = require('@/ai/services/comprehend-service');
    (comprehendService.analyzeSentiment as jest.Mock).mockResolvedValueOnce({ sentiment: 'POSITIVE' });
    const result = await (service as any).moderateAd('', 'https://example.com');
    expect(result.isApproved).toBe(true);
  });

  it('moderateAd rejects for inappropriate video content', async () => {
  const { rekognitionService } = require('@/ai/services/rekognition-service');
    (rekognitionService.moderateContent as jest.Mock).mockResolvedValueOnce({ isInappropriate: true, categories: ['Violence'] });
    const result = await (service as any).moderateAd('ads/camp/video.mp4', 'https://example.com');
    expect(result.isApproved).toBe(false);
    expect(result.notes).toMatch(/Inappropriate/);
  });

  it('moderateAd rejects for negative sentiment URL', async () => {
  const { comprehendService } = require('@/ai/services/comprehend-service');
    (comprehendService.analyzeSentiment as jest.Mock).mockResolvedValueOnce({ sentiment: 'NEGATIVE' });
    const result = await (service as any).moderateAd('', 'https://bad.example.com');
    expect(result.isApproved).toBe(false);
    expect(result.notes).toMatch(/Suspicious/);
  });

  it('moderateAd fails open to manual review on exception', async () => {
  const { rekognitionService } = require('@/ai/services/rekognition-service');
    (rekognitionService.moderateContent as jest.Mock).mockRejectedValueOnce(new Error('rekog down'));
    const result = await (service as any).moderateAd('ads/camp/video.mp4', 'https://example.com');
    expect(result.isApproved).toBe(false);
    expect(result.notes).toMatch(/manual review/i);
  });

  it('recordAdEngagement charges based on bid strategy variants', async () => {
    // Arrange impression fetch + campaign fetch for three strategies
    const impressions: any = {
      imp1: { impressionId: 'imp1', campaignId: 'campCPV', advertiserId: 'adv', userId: 'u', videoId: 'v1' },
      imp2: { impressionId: 'imp2', campaignId: 'campCPC', advertiserId: 'adv', userId: 'u', videoId: 'v2' },
      imp3: { impressionId: 'imp3', campaignId: 'campCPM', advertiserId: 'adv', userId: 'u', videoId: 'v3' },
    };
    const campaigns: Record<string, any> = {
      campCPV: buildCampaign({ campaignId: 'campCPV', budget: { total: 100, daily: 10, spent: 0, bidAmount: 5, bidStrategy: 'cpv' } }),
      campCPC: buildCampaign({ campaignId: 'campCPC', budget: { total: 100, daily: 10, spent: 0, bidAmount: 3, bidStrategy: 'cpc' } }),
      campCPM: buildCampaign({ campaignId: 'campCPM', budget: { total: 100, daily: 10, spent: 0, bidAmount: 10, bidStrategy: 'cpm' } }),
    };

    (service as any).docClient.send = jest.fn(async (cmd: any) => {
      // Distinguish command intent by presence of KeyConditionExpression & PK parameter
      if (cmd.input?.KeyConditionExpression && cmd.input.ExpressionAttributeValues?.[':pk']) {
        const pk: string = cmd.input.ExpressionAttributeValues[':pk'];
        if (pk.startsWith('IMPRESSION#')) {
          const id = pk.replace('IMPRESSION#','');
            return { Items: [impressions[id]] };
        }
        if (pk.startsWith('CAMPAIGN#')) {
          const id = pk.replace('CAMPAIGN#','');
          return { Items: [campaigns[id]] };
        }
      }
      return {}; // Updates / Puts
    });

    await service.recordAdEngagement('imp1', { watched: true }); // cpv
    await service.recordAdEngagement('imp2', { clicked: true }); // cpc
    await service.recordAdEngagement('imp3', { watched: false }); // cpm impression

    const updateCalls = ((service as any).docClient.send as jest.Mock).mock.calls.filter(c => c[0].constructor?.name === 'UpdateCommand');
    // Expect multiple updates including paidAmount attribute values present
    const paidUpdates = updateCalls.filter(c => JSON.stringify(c[0].input?.ExpressionAttributeValues || {}).includes('paidAmount'));
    expect(paidUpdates.length).toBeGreaterThanOrEqual(3);
  });
});
