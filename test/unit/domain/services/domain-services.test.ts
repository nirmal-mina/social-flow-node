import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import {
  TimelineService,
  PostValidationService,
  UserInteractionService,
  ModerationService,
  FeedRankingPolicy,
  type ModerationScores,
} from '../../../../src/domain/services/index.js';
import { Post, PostVisibility, ModerationStatus } from '../../../../src/domain/entities/index.js';

describe('TimelineService', () => {
  let service: TimelineService;
  let mockPostRepo: any;
  let mockUserRepo: any;
  let mockFollowRepo: any;

  beforeEach(() => {
    mockPostRepo = {
      findById: jest.fn(),
      findByAuthorId: jest.fn(),
      save: jest.fn(),
    };
    mockUserRepo = {
      findById: jest.fn(),
    };
    mockFollowRepo = {
      isFollowing: jest.fn(),
      getFollowers: jest.fn(),
      getFollowingCount: jest.fn(),
    };

    service = new TimelineService(mockPostRepo, mockUserRepo, mockFollowRepo);
  });

  describe('calculateTimelineScore', () => {
    it('should calculate higher score for recent engaging posts', () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Test post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 100,
        commentCount: 20,
        viewCount: 500,
        shareCount: 10,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(Date.now() - 1000 * 60 * 60), // 1 hour ago
        updatedAt: new Date(),
      };

      const score = service.calculateTimelineScore(post, true);

      expect(score).toBeGreaterThan(0);
      expect(typeof score).toBe('number');
    });

    it('should give higher score when viewer follows author', () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Test post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 50,
        commentCount: 10,
        viewCount: 200,
        shareCount: 5,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(Date.now() - 1000 * 60 * 60),
        updatedAt: new Date(),
      };

      const scoreWithFollow = service.calculateTimelineScore(post, true);
      const scoreWithoutFollow = service.calculateTimelineScore(post, false);

      expect(scoreWithFollow).toBeGreaterThan(scoreWithoutFollow);
    });

    it('should give lower score for older posts', () => {
      const recentPost: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Recent post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 50,
        commentCount: 10,
        viewCount: 200,
        shareCount: 5,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(Date.now() - 1000 * 60 * 60), // 1 hour ago
        updatedAt: new Date(),
      };

      const oldPost: Post = {
        ...recentPost,
        id: 'post-2',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48), // 48 hours ago
      };

      const recentScore = service.calculateTimelineScore(recentPost, false);
      const oldScore = service.calculateTimelineScore(oldPost, false);

      expect(recentScore).toBeGreaterThan(oldScore);
    });

    it('should handle posts with zero engagement', () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'New post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 0,
        commentCount: 0,
        viewCount: 0,
        shareCount: 0,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const score = service.calculateTimelineScore(post, false);

      expect(score).toBe(0);
    });
  });

  describe('shouldAddToTimeline', () => {
    it('should not add private posts', async () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Private post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 50,
        commentCount: 10,
        viewCount: 200,
        shareCount: 5,
        visibility: PostVisibility.PRIVATE,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await service.shouldAddToTimeline('user-2', post);

      expect(result).toBe(false);
    });

    it('should not add flagged posts', async () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Flagged post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 50,
        commentCount: 10,
        viewCount: 200,
        shareCount: 5,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.FLAGGED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await service.shouldAddToTimeline('user-2', post);

      expect(result).toBe(false);
    });

    it('should not add rejected posts', async () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Rejected post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 50,
        commentCount: 10,
        viewCount: 200,
        shareCount: 5,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.REJECTED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await service.shouldAddToTimeline('user-2', post);

      expect(result).toBe(false);
    });

    it('should add posts from followed users', async () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Good post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 50,
        commentCount: 10,
        viewCount: 200,
        shareCount: 5,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockFollowRepo.isFollowing.mockResolvedValue(true);

      const result = await service.shouldAddToTimeline('user-2', post);

      expect(result).toBe(true);
      expect(mockFollowRepo.isFollowing).toHaveBeenCalledWith('user-2', 'user-1');
    });

    it('should add viral public posts even if not following', async () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Viral post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 1500, // Above viral threshold
        commentCount: 200,
        viewCount: 5000,
        shareCount: 300,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockFollowRepo.isFollowing.mockResolvedValue(false);

      const result = await service.shouldAddToTimeline('user-2', post);

      expect(result).toBe(true);
    });

    it('should not add non-viral posts from non-followed users', async () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Regular post',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 50, // Below viral threshold
        commentCount: 10,
        viewCount: 200,
        shareCount: 5,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockFollowRepo.isFollowing.mockResolvedValue(false);

      const result = await service.shouldAddToTimeline('user-2', post);

      expect(result).toBe(false);
    });
  });
});

describe('PostValidationService', () => {
  let service: PostValidationService;

  beforeEach(() => {
    service = new PostValidationService();
  });

  describe('validatePostContent', () => {
    it('should validate valid post content', () => {
      expect(() => {
        service.validatePostContent('This is a valid post', [], [], []);
      }).not.toThrow();
    });

    it('should reject empty text with no media', () => {
      expect(() => {
        service.validatePostContent('', [], [], []);
      }).toThrow('Post must contain text or media');
    });

    it('should accept empty text with media', () => {
      const media = [{ id: '1', type: 'IMAGE' as any, url: 'http://example.com/image.jpg' }];

      expect(() => {
        service.validatePostContent('', media, [], []);
      }).not.toThrow();
    });

    it('should reject posts exceeding max length', () => {
      const longText = 'a'.repeat(5001); // Over 5000 character limit

      expect(() => {
        service.validatePostContent(longText, [], [], []);
      }).toThrow('Post text exceeds maximum length of 5000 characters');
    });

    it('should validate post with maximum allowed length', () => {
      const maxLengthText = 'a'.repeat(5000);

      expect(() => {
        service.validatePostContent(maxLengthText, [], [], []);
      }).not.toThrow();
    });

    it('should reject too many hashtags', () => {
      const hashtags = Array.from({ length: 31 }, (_, i) => `tag${i}`); // Over 30 limit

      expect(() => {
        service.validatePostContent('Test', [], hashtags, []);
      }).toThrow('Maximum 30 hashtags allowed');
    });

    it('should reject too many mentions', () => {
      const mentions = Array.from({ length: 51 }, (_, i) => `user${i}`); // Over 50 limit

      expect(() => {
        service.validatePostContent('Test', [], [], mentions);
      }).toThrow('Maximum 50 mentions allowed');
    });

    it('should reject too many media items', () => {
      const media = Array.from({ length: 11 }, (_, i) => ({
        id: `${i}`,
        type: 'IMAGE' as any,
        url: `http://example.com/image${i}.jpg`,
      })); // Over 10 limit

      expect(() => {
        service.validatePostContent('Test', media, [], []);
      }).toThrow('Maximum 10 media items allowed');
    });

    it('should reject invalid hashtag format', () => {
      const hashtags = ['valid_tag', 'invalid tag']; // Space not allowed

      expect(() => {
        service.validatePostContent('Test', [], hashtags, []);
      }).toThrow(/Invalid hashtag format/);
    });

    it('should accept valid hashtag formats', () => {
      const hashtags = ['tech', 'coding123', 'web_dev', 'AI_ML_2024'];

      expect(() => {
        service.validatePostContent('Test', [], hashtags, []);
      }).not.toThrow();
    });
  });

  describe('extractHashtags', () => {
    it('should extract hashtags from text', () => {
      const text = 'Hello #world this is a #test post with #multiple #hashtags';

      const hashtags = service.extractHashtags(text);

      expect(hashtags).toEqual(['world', 'test', 'multiple', 'hashtags']);
    });

    it('should extract hashtags without duplicates', () => {
      const text = 'Test #coding and #coding again #CODING';

      const hashtags = service.extractHashtags(text);

      // Should normalize to lowercase and remove duplicates
      expect(hashtags).toEqual(['coding']);
      expect(hashtags.length).toBe(1);
    });

    it('should handle text without hashtags', () => {
      const text = 'This post has no hashtags at all';

      const hashtags = service.extractHashtags(text);

      expect(hashtags).toEqual([]);
    });

    it('should extract hashtags at end of text', () => {
      const text = 'Check out my post #awesome';

      const hashtags = service.extractHashtags(text);

      expect(hashtags).toContain('awesome');
    });

    it('should extract hashtags with underscores and numbers', () => {
      const text = 'Testing #web3_development and #ai2024';

      const hashtags = service.extractHashtags(text);

      expect(hashtags).toContain('web3_development');
      expect(hashtags).toContain('ai2024');
    });

    it('should handle multiple hashtags on same line', () => {
      const text = '#tag1 #tag2 #tag3';

      const hashtags = service.extractHashtags(text);

      expect(hashtags).toHaveLength(3);
    });
  });

  describe('extractMentions', () => {
    it('should extract mentions from text', () => {
      const text = 'Hey @john and @jane check this out @bob';

      const mentions = service.extractMentions(text);

      expect(mentions).toEqual(['john', 'jane', 'bob']);
    });

    it('should extract mentions without duplicates', () => {
      const text = 'Hey @john and @john again @JOHN';

      const mentions = service.extractMentions(text);

      expect(mentions).toEqual(['john']);
      expect(mentions.length).toBe(1);
    });

    it('should handle text without mentions', () => {
      const text = 'This post has no mentions';

      const mentions = service.extractMentions(text);

      expect(mentions).toEqual([]);
    });
  });
});

describe('UserInteractionService', () => {
  let service: UserInteractionService;
  let mockFollowRepo: any;

  beforeEach(() => {
    mockFollowRepo = {
      isFollowing: jest.fn(),
      getFollowingCount: jest.fn(),
    };

    service = new UserInteractionService();
  });

  describe('canFollow', () => {
    it('should not allow following yourself', async () => {
      const result = await service.canFollow('user-1', 'user-1', mockFollowRepo);

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Cannot follow yourself');
    });

    it('should not allow following if already following', async () => {
      mockFollowRepo.isFollowing.mockResolvedValue(true);

      const result = await service.canFollow('user-1', 'user-2', mockFollowRepo);

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Already following this user');
    });

    it('should not allow following if follow limit reached', async () => {
      mockFollowRepo.isFollowing.mockResolvedValue(false);
      mockFollowRepo.getFollowingCount.mockResolvedValue(10000); // At limit

      const result = await service.canFollow('user-1', 'user-2', mockFollowRepo);

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Follow limit reached');
    });

    it('should allow following if all conditions met', async () => {
      mockFollowRepo.isFollowing.mockResolvedValue(false);
      mockFollowRepo.getFollowingCount.mockResolvedValue(100);

      const result = await service.canFollow('user-1', 'user-2', mockFollowRepo);

      expect(result.allowed).toBe(true);
      expect(result.reason).toBeUndefined();
    });
  });

  describe('canUnfollow', () => {
    it('should not allow unfollowing if not following', async () => {
      mockFollowRepo.isFollowing.mockResolvedValue(false);

      const result = await service.canUnfollow('user-1', 'user-2', mockFollowRepo);

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Not following this user');
    });

    it('should allow unfollowing if currently following', async () => {
      mockFollowRepo.isFollowing.mockResolvedValue(true);

      const result = await service.canUnfollow('user-1', 'user-2', mockFollowRepo);

      expect(result.allowed).toBe(true);
      expect(result.reason).toBeUndefined();
    });
  });
});

describe('ModerationService', () => {
  let service: ModerationService;

  beforeEach(() => {
    service = new ModerationService();
  });

  describe('shouldFlagContent', () => {
    it('should not flag clean content', () => {
      const scores: ModerationScores = {
        spam: 0.1,
        toxicity: 0.1,
        nsfw: 0.1,
      };

      const result = service.shouldFlagContent(scores);

      expect(result).toBe(false);
    });

    it('should flag high spam content', () => {
      const scores: ModerationScores = {
        spam: 0.8,
        toxicity: 0.1,
        nsfw: 0.1,
      };

      const result = service.shouldFlagContent(scores);

      expect(result).toBe(true);
    });

    it('should flag high toxicity content', () => {
      const scores: ModerationScores = {
        spam: 0.1,
        toxicity: 0.9,
        nsfw: 0.1,
      };

      const result = service.shouldFlagContent(scores);

      expect(result).toBe(true);
    });

    it('should flag NSFW content', () => {
      const scores: ModerationScores = {
        spam: 0.1,
        toxicity: 0.1,
        nsfw: 0.8,
      };

      const result = service.shouldFlagContent(scores);

      expect(result).toBe(true);
    });

    it('should flag if any threshold exceeded', () => {
      const scores: ModerationScores = {
        spam: 0.75,
        toxicity: 0.85,
        nsfw: 0.8,
      };

      const result = service.shouldFlagContent(scores);

      expect(result).toBe(true);
    });
  });

  describe('determineAction', () => {
    it('should auto-approve clean content', () => {
      const scores: ModerationScores = {
        spam: 0.1,
        toxicity: 0.1,
        nsfw: 0.1,
      };

      const action = service.determineAction(scores);

      expect(action).toBe('AUTO_APPROVE');
    });

    it('should flag for review moderately problematic content', () => {
      const scores: ModerationScores = {
        spam: 0.75,
        toxicity: 0.7,
        nsfw: 0.6,
      };

      const action = service.determineAction(scores);

      expect(action).toBe('FLAG_FOR_REVIEW');
    });

    it('should auto-reject extremely toxic content', () => {
      const scores: ModerationScores = {
        spam: 0.5,
        toxicity: 0.96,
        nsfw: 0.5,
      };

      const action = service.determineAction(scores);

      expect(action).toBe('AUTO_REJECT');
    });

    it('should auto-reject extreme spam', () => {
      const scores: ModerationScores = {
        spam: 0.95,
        toxicity: 0.3,
        nsfw: 0.2,
      };

      const action = service.determineAction(scores);

      expect(action).toBe('AUTO_REJECT');
    });

    it('should auto-reject extreme NSFW', () => {
      const scores: ModerationScores = {
        spam: 0.2,
        toxicity: 0.3,
        nsfw: 0.92,
      };

      const action = service.determineAction(scores);

      expect(action).toBe('AUTO_REJECT');
    });
  });
});

describe('FeedRankingPolicy', () => {
  describe('calculateRecencyFactor', () => {
    it('should return 1 for brand new content', () => {
      const factor = FeedRankingPolicy.calculateRecencyFactor(0);

      expect(factor).toBe(1);
    });

    it('should return ~0.5 for content at half-life (6 hours)', () => {
      const sixHoursInSeconds = 6 * 3600;
      const factor = FeedRankingPolicy.calculateRecencyFactor(sixHoursInSeconds);

      expect(factor).toBeGreaterThan(0.45);
      expect(factor).toBeLessThan(0.55);
    });

    it('should return lower values for older content', () => {
      const oneHour = 3600;
      const twelveHours = 12 * 3600;
      const twentyFourHours = 24 * 3600;

      const factor1h = FeedRankingPolicy.calculateRecencyFactor(oneHour);
      const factor12h = FeedRankingPolicy.calculateRecencyFactor(twelveHours);
      const factor24h = FeedRankingPolicy.calculateRecencyFactor(twentyFourHours);

      expect(factor1h).toBeGreaterThan(factor12h);
      expect(factor12h).toBeGreaterThan(factor24h);
    });
  });

  describe('calculateEngagementRate', () => {
    it('should calculate engagement rate correctly', () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Test',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 100,
        commentCount: 20,
        viewCount: 1000,
        shareCount: 10,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const rate = FeedRankingPolicy.calculateEngagementRate(post);

      // 100 + (20 * 2) + (10 * 3) = 170 / 1000 = 0.17
      expect(rate).toBe(0.17);
    });

    it('should handle zero views without division by zero', () => {
      const post: Post = {
        id: 'post-1',
        authorId: 'user-1',
        text: 'Test',
        media: [],
        hashtags: [],
        mentions: [],
        likeCount: 10,
        commentCount: 2,
        viewCount: 0,
        shareCount: 1,
        visibility: PostVisibility.PUBLIC,
        moderationStatus: ModerationStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(() => {
        FeedRankingPolicy.calculateEngagementRate(post);
      }).not.toThrow();
    });
  });

  describe('calculateDiversityPenalty', () => {
    it('should return 0 penalty for different content', () => {
      const recentContent = [
        { authorId: 'user-1', hashtags: ['tech'] },
        { authorId: 'user-2', hashtags: ['food'] },
      ];

      const candidate = { authorId: 'user-3', hashtags: ['travel'] };

      const penalty = FeedRankingPolicy.calculateDiversityPenalty(recentContent, candidate);

      expect(penalty).toBe(0);
    });

    it('should penalize same author appearing multiple times', () => {
      const recentContent = [
        { authorId: 'user-1', hashtags: ['tech'] },
        { authorId: 'user-1', hashtags: ['coding'] },
      ];

      const candidate = { authorId: 'user-1', hashtags: ['javascript'] };

      const penalty = FeedRankingPolicy.calculateDiversityPenalty(recentContent, candidate);

      expect(penalty).toBeGreaterThan(0);
    });

    it('should penalize overlapping hashtags', () => {
      const recentContent = [
        { authorId: 'user-1', hashtags: ['tech', 'ai'] },
        { authorId: 'user-2', hashtags: ['ai', 'ml'] },
      ];

      const candidate = { authorId: 'user-3', hashtags: ['ai', 'coding'] };

      const penalty = FeedRankingPolicy.calculateDiversityPenalty(recentContent, candidate);

      expect(penalty).toBeGreaterThan(0);
    });

    it('should cap penalty at 1.0', () => {
      const recentContent = Array.from({ length: 20 }, () => ({
        authorId: 'user-1',
        hashtags: ['tech', 'ai', 'ml', 'coding'],
      }));

      const candidate = { authorId: 'user-1', hashtags: ['tech', 'ai', 'ml', 'coding'] };

      const penalty = FeedRankingPolicy.calculateDiversityPenalty(recentContent, candidate);

      expect(penalty).toBeLessThanOrEqual(1.0);
    });
  });
});
