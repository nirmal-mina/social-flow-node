import { PersonalizedFeedService, FeedRequest, FeedResponse } from '@application/services/personalized-feed-service';
import { redisCacheService } from '@infrastructure/cache/redis-cache';
import { metricsService } from '@observability/metrics';
import { logger } from '@observability/logger';
import { personalizeService } from '@ai/services/personalize-service';
import { comprehendService } from '@ai/services/comprehend-service';

jest.mock('@infrastructure/cache/redis-cache', () => ({
  redisCacheService: {
    get: jest.fn(),
    set: jest.fn(),
  },
}));
jest.mock('@observability/metrics');
jest.mock('@observability/logger');
jest.mock('@ai/services/comprehend-service');

describe('PersonalizedFeedService', () => {
  let service: PersonalizedFeedService;

  beforeEach(() => {
    service = new PersonalizedFeedService();
    jest.clearAllMocks();
  });

  it('should generate a home feed and cache the result', async () => {
    // Mock dependencies
  (redisCacheService.get as jest.Mock).mockResolvedValueOnce(undefined);
    (service as any).getUserProfile = jest.fn().mockResolvedValue({ userId: 'u1', interests: [], favoriteCategories: [], preferredLanguages: [], avgWatchDuration: 0, preferredVideoLength: 'short', activeHours: [], location: { country: '', region: '', city: '', timezone: '' }, demographics: { age: 0, gender: '' }, behavior: { watchHistory: [], likedVideos: [], commentedVideos: [], sharedVideos: [], searchHistory: [] }, following: [], subscribers: [] });
    (service as any).getPersonalizedRecommendations = jest.fn().mockResolvedValue([]);
    (service as any).getFollowingContent = jest.fn().mockResolvedValue([]);
    (service as any).getTrendingContent = jest.fn().mockResolvedValue([]);
    (service as any).getExplorationContent = jest.fn().mockResolvedValue([]);
    (service as any).deduplicateContent = jest.fn((arr) => arr);
    (service as any).rankContent = jest.fn((arr) => arr);
    (service as any).injectAds = jest.fn((arr) => arr);
    (service as any).applyDiversityFilters = jest.fn((arr) => arr);

    const request: FeedRequest = { userId: 'u1', feedType: 'home' };
    const response = await service.generateHomeFeed(request);

    expect(response).toHaveProperty('items');
  expect(redisCacheService.set).toHaveBeenCalled();
    expect(metricsService.recordLatency).toHaveBeenCalled();
    expect(metricsService.recordCustomMetric).toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith('Feed generated successfully', expect.any(Object));
  });

  it('should return cached feed if available', async () => {
    const cached: FeedResponse = { items: [], nextOffset: 0, totalCount: 0, hasMore: false, generatedAt: new Date(), feedId: 'f1' };
  (redisCacheService.get as jest.Mock).mockResolvedValueOnce(cached);
    const request: FeedRequest = { userId: 'u1', feedType: 'home' };
    const service = new PersonalizedFeedService();
    const result = await service.generateHomeFeed(request);
    expect(result).toBe(cached);
    expect(logger.info).toHaveBeenCalledWith('Returning cached feed', { userId: 'u1' });
  });

  it('should throw and log error if feed generation fails', async () => {
  (redisCacheService.get as jest.Mock).mockResolvedValueOnce(undefined);
    (service as any).getUserProfile = jest.fn().mockRejectedValue(new Error('fail'));
    const request: FeedRequest = { userId: 'u1', feedType: 'home' };
    await expect(service.generateHomeFeed(request)).rejects.toThrow('fail');
    expect(logger.error).toHaveBeenCalledWith('Failed to generate feed', expect.any(Object));
  });
});
