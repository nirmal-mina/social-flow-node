import type { Post, User, Comment } from '../entities/index.js';
import type { PostRepository, UserRepository, FollowRepository } from '../repositories/index.js';
import { ContentScore, HashtagValue } from '../value-objects/index.js';
import { ValidationError } from '@utils/errors.js';

/**
 * Domain Service: Handles timeline generation logic
 * Implements fan-out on write pattern for optimized reads
 */
export class TimelineService {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly userRepository: UserRepository,
    private readonly followRepository: FollowRepository,
  ) {}

  /**
   * Calculate relevance score for timeline ranking
   * Based on recency, engagement, and user affinity
   */
  calculateTimelineScore(post: Post, viewerFollowsAuthor: boolean): number {
    const ageInHours = (Date.now() - post.createdAt.getTime()) / (1000 * 60 * 60);
    const engagementScore = post.likeCount + post.commentCount * 2 + post.shareCount * 3;
    const recencyDecay = Math.exp(-ageInHours / 24); // 24-hour half-life
    const affinityBoost = viewerFollowsAuthor ? 1.5 : 1.0;

    return engagementScore * recencyDecay * affinityBoost;
  }

  /**
   * Determine if a post should be added to user's timeline
   */
  async shouldAddToTimeline(userId: string, post: Post): Promise<boolean> {
    // Don't add private posts
    if (post.visibility === 'PRIVATE') return false;

    // Don't add flagged/rejected content
    if (post.moderationStatus === 'FLAGGED' || post.moderationStatus === 'REJECTED') {
      return false;
    }

    // Add if user follows author
    const isFollowing = await this.followRepository.isFollowing(userId, post.authorId);
    if (isFollowing) return true;

    // Add if public and highly engaging (viral threshold)
    if (post.visibility === 'PUBLIC' && post.likeCount > 1000) {
      return true;
    }

    return false;
  }
}

/**
 * Domain Service: Handles post validation and business rules
 */
export class PostValidationService {
  private readonly MAX_TEXT_LENGTH = 5000;
  private readonly MAX_HASHTAGS = 30;
  private readonly MAX_MENTIONS = 50;
  private readonly MAX_MEDIA_ITEMS = 10;

  validatePostContent(text: string, media: unknown[], hashtags: string[], mentions: string[]): void {
    if (text.length === 0 && media.length === 0) {
      throw new Error('Post must contain text or media');
    }

    if (text.length > this.MAX_TEXT_LENGTH) {
      throw new Error(`Post text exceeds maximum length of ${this.MAX_TEXT_LENGTH} characters`);
    }

    if (hashtags.length > this.MAX_HASHTAGS) {
      throw new Error(`Maximum ${this.MAX_HASHTAGS} hashtags allowed`);
    }

    if (mentions.length > this.MAX_MENTIONS) {
      throw new Error(`Maximum ${this.MAX_MENTIONS} mentions allowed`);
    }

    if (media.length > this.MAX_MEDIA_ITEMS) {
      throw new Error(`Maximum ${this.MAX_MEDIA_ITEMS} media items allowed`);
    }

    // Validate hashtag format
    for (const tag of hashtags) {
      if (!/^[\w\d_]+$/.test(tag)) {
        throw new Error(`Invalid hashtag format: ${tag}`);
      }
    }
  }

  extractHashtags(text: string): string[] {
    const hashtagRegex = /#([\w\d_]+)/g;
    const matches = text.match(hashtagRegex);
    return matches ? [...new Set(matches.map((tag) => tag.slice(1).toLowerCase()))] : [];
  }

  extractMentions(text: string): string[] {
    const mentionRegex = /@([\w\d_]+)/g;
    const matches = text.match(mentionRegex);
    return matches ? [...new Set(matches.map((mention) => mention.slice(1).toLowerCase()))] : [];
  }
}

/**
 * Domain Service: User interaction rules
 */
export class UserInteractionService {
  private readonly MAX_FOLLOW_LIMIT = 10_000;

  async canFollow(followerId: string, followingId: string, followRepository: FollowRepository): Promise<{ allowed: boolean; reason?: string }> {
    if (followerId === followingId) {
      return { allowed: false, reason: 'Cannot follow yourself' };
    }

    const isAlreadyFollowing = await followRepository.isFollowing(followerId, followingId);
    if (isAlreadyFollowing) {
      return { allowed: false, reason: 'Already following this user' };
    }

    const followingCount = await followRepository.getFollowingCount(followerId);
    if (followingCount >= this.MAX_FOLLOW_LIMIT) {
      return { allowed: false, reason: 'Follow limit reached' };
    }

    return { allowed: true };
  }

  async canUnfollow(followerId: string, followingId: string, followRepository: FollowRepository): Promise<{ allowed: boolean; reason?: string }> {
    const isFollowing = await followRepository.isFollowing(followerId, followingId);
    if (!isFollowing) {
      return { allowed: false, reason: 'Not following this user' };
    }

    return { allowed: true };
  }
}

/**
 * Domain Service: Content moderation rules
 */
export class ModerationService {
  private readonly SPAM_THRESHOLD = 0.7;
  private readonly TOXICITY_THRESHOLD = 0.8;
  private readonly NSFW_THRESHOLD = 0.75;

  shouldFlagContent(scores: ModerationScores): boolean {
    return (
      scores.spam > this.SPAM_THRESHOLD ||
      scores.toxicity > this.TOXICITY_THRESHOLD ||
      scores.nsfw > this.NSFW_THRESHOLD
    );
  }

  determineAction(scores: ModerationScores): ModerationAction {
    if (scores.spam > 0.9 || scores.toxicity > 0.95 || scores.nsfw > 0.9) {
      return 'AUTO_REJECT';
    }

    if (this.shouldFlagContent(scores)) {
      return 'FLAG_FOR_REVIEW';
    }

    return 'AUTO_APPROVE';
  }
}

export interface ModerationScores {
  spam: number;
  toxicity: number;
  nsfw: number;
  violence?: number;
}

export type ModerationAction = 'AUTO_APPROVE' | 'FLAG_FOR_REVIEW' | 'AUTO_REJECT';

// ============================================================================
// PRODUCTION-GRADE DOMAIN SERVICES
// ============================================================================

// ============ Feed Ranking Policy ============

export interface FeedRankingParams {
  recency: number; // 0-1, where 1 is most recent
  engagementRate: number; // likes + comments + shares per view
  socialProximity: number; // 0-1, closeness in social graph
  diversityPenalty: number; // 0-1, penalty for similar content
  userInterestScore: number; // 0-1, match with user interests
}

export class FeedRankingPolicy {
  // Weights for ranking formula (tunable via AB testing)
  private static readonly WEIGHTS = {
    recency: 0.25,
    engagement: 0.30,
    social: 0.20,
    diversity: 0.15,
    interest: 0.10,
  };

  static calculateScore(params: FeedRankingParams): ContentScore {
    // Time-decay function: exponential decay with half-life of 6 hours
    const recencyScore = Math.pow(params.recency, 0.3);
    
    // Engagement score with diminishing returns (log scale)
    const engagementScore = Math.log10(1 + params.engagementRate * 100) / 2;
    
    // Social proximity bonus
    const socialScore = params.socialProximity;
    
    // Diversity: penalize similar recent content
    const diversityScore = 1 - params.diversityPenalty;
    
    // User interest alignment
    const interestScore = params.userInterestScore;
    
    // Weighted sum
    const finalScore = 
      this.WEIGHTS.recency * recencyScore +
      this.WEIGHTS.engagement * engagementScore +
      this.WEIGHTS.social * socialScore +
      this.WEIGHTS.diversity * diversityScore +
      this.WEIGHTS.interest * interestScore;
    
    // Scale to 0-1000000 range
    return ContentScore.from(finalScore * 1000000);
  }

  /**
   * Calculate time decay factor
   * @param ageInSeconds Age of content in seconds
   * @returns Decay factor between 0 and 1
   */
  static calculateRecencyFactor(ageInSeconds: number): number {
    const halfLifeHours = 6;
    const halfLifeSeconds = halfLifeHours * 3600;
    return Math.exp(-(Math.log(2) * ageInSeconds) / halfLifeSeconds);
  }

  /**
   * Calculate engagement rate
   */
  static calculateEngagementRate(post: Post): number {
    const totalEngagements = post.likeCount + post.commentCount * 2 + post.shareCount * 3;
    const views = Math.max(post.viewCount, 1); // Avoid division by zero
    return totalEngagements / views;
  }

  /**
   * Diversity penalty based on content similarity
   * @param recentContent IDs of recently shown content
   * @param candidate Candidate content to score
   * @returns Penalty factor 0-1 (0 = no penalty, 1 = maximum penalty)
   */
  static calculateDiversityPenalty(
    recentContent: Array<{ authorId: string; hashtags: string[] }>,
    candidate: { authorId: string; hashtags: string[] }
  ): number {
    let penalty = 0;
    
    // Penalize same author (prevents feed domination)
    const sameAuthorCount = recentContent.filter(c => c.authorId === candidate.authorId).length;
    penalty += Math.min(sameAuthorCount * 0.2, 0.5);
    
    // Penalize overlapping hashtags
    const candidateHashtags = new Set(candidate.hashtags);
    const overlapCount = recentContent.reduce((sum, content) => {
      const overlap = content.hashtags.filter(tag => candidateHashtags.has(tag)).length;
      return sum + overlap;
    }, 0);
    penalty += Math.min(overlapCount * 0.05, 0.3);
    
    return Math.min(penalty, 1);
  }
}

// ============ Recommendation Policy ============

export interface RecommendationContext {
  userId: string;
  followedUsers: string[];
  watchHistory: Array<{ videoId: string; completed: boolean }>;
  likedPosts: string[];
  interactedHashtags: string[];
}

export interface RecommendationCandidate {
  id: string;
  type: 'POST' | 'VIDEO' | 'USER';
  authorId: string;
  hashtags: string[];
  createdAt: Date;
  engagementScore: number;
}

export class RecommendationPolicy {
  /**
   * Fallback recommendation algorithm when Personalize is unavailable
   * Uses heuristic blend of signals
   */
  static generateFallbackRecommendations(
    context: RecommendationContext,
    candidates: RecommendationCandidate[],
    limit = 50
  ): RecommendationCandidate[] {
    const scored = candidates.map(candidate => ({
      candidate,
      score: this.calculateRecommendationScore(context, candidate),
    }));
    
    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);
    
    // Apply diversity filter
    const diverse = this.applyDiversityFilter(scored.map(s => s.candidate), limit);
    
    return diverse;
  }

  private static calculateRecommendationScore(
    context: RecommendationContext,
    candidate: RecommendationCandidate
  ): number {
    let score = 0;
    
    // Base engagement score
    score += candidate.engagementScore * 0.3;
    
    // Recency bonus (content < 24h)
    const ageHours = (Date.now() - candidate.createdAt.getTime()) / (1000 * 3600);
    if (ageHours < 24) {
      score += (24 - ageHours) / 24 * 0.2;
    }
    
    // Social proximity: content from followed users
    if (context.followedUsers.includes(candidate.authorId)) {
      score += 0.25;
    }
    
    // Content similarity: overlapping hashtags
    const candidateHashtags = new Set(candidate.hashtags);
    const overlapCount = context.interactedHashtags.filter(tag => 
      candidateHashtags.has(tag)
    ).length;
    score += Math.min(overlapCount * 0.05, 0.2);
    
    // Watch history signal (for videos)
    if (candidate.type === 'VIDEO') {
      const completedWatchCount = context.watchHistory.filter(h => h.completed).length;
      score += completedWatchCount * 0.001; // Small bonus for engaged users
    }
    
    return score;
  }

  /**
   * Apply diversity filtering to prevent repetitive recommendations
   */
  private static applyDiversityFilter(
    candidates: RecommendationCandidate[],
    limit: number
  ): RecommendationCandidate[] {
    const result: RecommendationCandidate[] = [];
    const authorCounts = new Map<string, number>();
    const hashtagCounts = new Map<string, number>();
    
    for (const candidate of candidates) {
      if (result.length >= limit) break;
      
      // Limit items per author (max 3)
      const authorCount = authorCounts.get(candidate.authorId) || 0;
      if (authorCount >= 3) continue;
      
      // Limit hashtag repetition
      const hashtagOverlap = candidate.hashtags.filter(tag => 
        (hashtagCounts.get(tag) || 0) >= 2
      ).length;
      if (hashtagOverlap >= 2) continue;
      
      result.push(candidate);
      authorCounts.set(candidate.authorId, authorCount + 1);
      candidate.hashtags.forEach(tag => {
        hashtagCounts.set(tag, (hashtagCounts.get(tag) || 0) + 1);
      });
    }
    
    return result;
  }

  /**
   * Cold-start strategy for new users with no history
   */
  static generateColdStartRecommendations(
    candidates: RecommendationCandidate[],
    limit = 50
  ): RecommendationCandidate[] {
    // For cold start, prioritize:
    // 1. Trending content (high engagement)
    // 2. Recent content
    // 3. Diverse sources
    
    const scored = candidates.map(c => ({
      candidate: c,
      score: c.engagementScore * 0.6 + 
             this.calculateRecencyBonus(c.createdAt) * 0.4,
    }));
    
    scored.sort((a, b) => b.score - a.score);
    
    return this.applyDiversityFilter(scored.map(s => s.candidate), limit);
  }

  private static calculateRecencyBonus(createdAt: Date): number {
    const ageHours = (Date.now() - createdAt.getTime()) / (1000 * 3600);
    if (ageHours < 24) return 1.0;
    if (ageHours < 72) return 0.7;
    if (ageHours < 168) return 0.4;
    return 0.1;
  }
}

// ============ Enhanced Moderation Policy ============

export interface ModerationSignals {
  rekognitionLabels?: Array<{ name: string; confidence: number }>;
  rekognitionModeration?: Array<{ name: string; confidence: number }>;
  comprehendToxicity?: number; // 0-1
  comprehendSentiment?: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' | 'MIXED';
  userReportCount?: number;
  authorReputation?: number; // 0-1
}

export enum ModerationDecision {
  AUTO_APPROVE = 'AUTO_APPROVE',
  AUTO_REJECT = 'AUTO_REJECT',
  MANUAL_REVIEW = 'MANUAL_REVIEW',
}

export interface ModerationResult {
  decision: ModerationDecision;
  confidence: number;
  reasons: string[];
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export class ModerationPolicy {
  // Thresholds (tunable)
  private static readonly THRESHOLDS = {
    toxicityAutoReject: 0.85,
    toxicityManualReview: 0.60,
    nsfw: 0.90,
    violence: 0.85,
    offensiveSymbols: 0.80,
    userReportsManualReview: 3,
    lowReputationPenalty: 0.5,
  };

  static evaluateContent(
    _content: { text?: string; mediaType?: 'IMAGE' | 'VIDEO' },
    signals: ModerationSignals
  ): ModerationResult {
    const reasons: string[] = [];
    let riskScore = 0;
    let severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW';
    
    // Text toxicity check
    if (signals.comprehendToxicity !== undefined) {
      if (signals.comprehendToxicity >= this.THRESHOLDS.toxicityAutoReject) {
        riskScore += 1.0;
        severity = 'CRITICAL';
        reasons.push(`High toxicity detected (${(signals.comprehendToxicity * 100).toFixed(1)}%)`);
      } else if (signals.comprehendToxicity >= this.THRESHOLDS.toxicityManualReview) {
        riskScore += 0.5;
        severity = severity === 'LOW' ? 'MEDIUM' : severity;
        reasons.push(`Moderate toxicity detected (${(signals.comprehendToxicity * 100).toFixed(1)}%)`);
      }
    }
    
    // Media moderation labels
    if (signals.rekognitionModeration) {
      for (const label of signals.rekognitionModeration) {
        const confidence = label.confidence / 100;
        
        if (label.name.includes('Explicit Nudity') && confidence >= this.THRESHOLDS.nsfw) {
          riskScore += 1.0;
          severity = 'CRITICAL';
          reasons.push(`NSFW content detected: ${label.name}`);
        } else if (label.name.includes('Violence') && confidence >= this.THRESHOLDS.violence) {
          riskScore += 0.8;
          severity = severity === 'LOW' ? 'HIGH' : severity;
          reasons.push(`Violent content detected: ${label.name}`);
        } else if (label.name.includes('Hate Symbols') && confidence >= this.THRESHOLDS.offensiveSymbols) {
          riskScore += 1.0;
          severity = 'CRITICAL';
          reasons.push(`Offensive symbols detected: ${label.name}`);
        }
      }
    }
    
    // User reports
    if (signals.userReportCount && signals.userReportCount >= this.THRESHOLDS.userReportsManualReview) {
      riskScore += 0.4;
      severity = severity === 'LOW' ? 'MEDIUM' : severity;
      reasons.push(`Multiple user reports (${signals.userReportCount})`);
    }
    
    // Author reputation penalty
    if (signals.authorReputation !== undefined && signals.authorReputation < this.THRESHOLDS.lowReputationPenalty) {
      riskScore += 0.2;
      reasons.push('Low author reputation');
    }
    
    // Decision logic
    let decision: ModerationDecision;
    if (riskScore >= 1.0) {
      decision = ModerationDecision.AUTO_REJECT;
    } else if (riskScore >= 0.4) {
      decision = ModerationDecision.MANUAL_REVIEW;
    } else {
      decision = ModerationDecision.AUTO_APPROVE;
    }
    
    return {
      decision,
      confidence: Math.min(riskScore, 1.0),
      reasons,
      severity,
    };
  }

  /**
   * Evaluate user account for potential ban/suspension
   */
  static evaluateUserBehavior(params: {
    violationCount: number;
    timeSpanDays: number;
    severitySum: number;
    previousWarnings: number;
  }): { action: 'NONE' | 'WARNING' | 'TEMP_BAN' | 'PERMANENT_BAN'; duration?: number } {
    const { violationCount, timeSpanDays, severitySum, previousWarnings } = params;
    
    // Critical violations (e.g., CSAM) -> immediate permanent ban
    if (severitySum >= 10) {
      return { action: 'PERMANENT_BAN' };
    }
    
    // Multiple violations in short time -> temp ban
    if (violationCount >= 3 && timeSpanDays <= 7) {
      const duration = Math.min(7 + previousWarnings * 7, 30); // 7-30 days
      return { action: 'TEMP_BAN', duration };
    }
    
    // Pattern of violations -> warning
    if (violationCount >= 2 && timeSpanDays <= 30) {
      return { action: 'WARNING' };
    }
    
    return { action: 'NONE' };
  }
}

// ============ Hashtag Extraction Service ============

export class HashtagExtractionService {
  private static readonly HASHTAG_REGEX = /#([\p{L}\p{N}_]+)/gu;
  private static readonly MAX_HASHTAGS = 30;
  private static readonly MIN_LENGTH = 2;
  private static readonly MAX_LENGTH = 100;

  /**
   * Extract and normalize hashtags from text
   */
  static extract(text: string): HashtagValue[] {
    const matches = text.matchAll(this.HASHTAG_REGEX);
    const hashtags = new Set<string>();
    
    for (const match of matches) {
      const tag = match[1];
      
      if (!tag || tag.length < this.MIN_LENGTH || tag.length > this.MAX_LENGTH) {
        continue;
      }
      
      // Normalize (NFKC + lowercase for indexing)
      const normalized = tag.normalize('NFKC').toLowerCase();
      hashtags.add(normalized);
      
      if (hashtags.size >= this.MAX_HASHTAGS) {
        break;
      }
    }
    
    return Array.from(hashtags).map(tag => HashtagValue.from(tag));
  }

  /**
   * Detect trending hashtags from a stream of posts
   */
  static detectTrending(
    recentCounts: Map<string, number>,
    historicalAverage: Map<string, number>,
    threshold = 2.0 // How many times above average = trending
  ): Array<{ hashtag: string; score: number }> {
    const trending: Array<{ hashtag: string; score: number }> = [];
    
    for (const [hashtag, recentCount] of recentCounts.entries()) {
      const average = historicalAverage.get(hashtag) || 1;
      const score = recentCount / average;
      
      if (score >= threshold) {
        trending.push({ hashtag, score });
      }
    }
    
    // Sort by score descending
    trending.sort((a, b) => b.score - a.score);
    
    return trending;
  }
}

// ============ Mention Resolver Service ============

export class MentionResolver {
  private static readonly MENTION_REGEX = /@([\w]+)/g;
  private static readonly MAX_MENTIONS = 10;

  /**
   * Extract @mentions from text
   * @returns Array of handles (without @)
   */
  static extractMentions(text: string): string[] {
    const matches = text.matchAll(this.MENTION_REGEX);
    const mentions = new Set<string>();
    
    for (const match of matches) {
      const handle = match[1];
      if (!handle) continue;
      mentions.add(handle.toLowerCase());
      
      if (mentions.size >= this.MAX_MENTIONS) {
        break;
      }
    }
    
    return Array.from(mentions);
  }

  /**
   * Detect mention storm (spam prevention)
   * @returns true if suspicious pattern detected
   */
  static detectMentionStorm(mentions: string[], postCount: number, timeWindowMinutes: number): boolean {
    // Suspicious if:
    // - More than 5 unique users mentioned per post
    // - More than 20 mentions total in time window
    const avgMentionsPerPost = mentions.length / postCount;
    
    if (avgMentionsPerPost > 5) return true;
    if (mentions.length > 20 && timeWindowMinutes <= 10) return true;
    
    return false;
  }
}

// ============ Duplicate Detection Service ============

export class DuplicateDetectionService {
  /**
   * Generate perceptual hash of media (placeholder)
   * In production, use actual image hashing library (e.g., phash, dhash)
   */
  static generateMediaHash(url: string): string {
    // TODO: Implement actual perceptual hashing
    // For now, return simple string hash as placeholder
    return this.simpleHash(url).toString(16).padStart(16, '0').substring(0, 16);
  }

  /**
   * Detect near-duplicate text using MinHash / simhash
   * Simplified implementation
   */
  static generateTextFingerprint(text: string): string {
    // Normalize text
    const normalized = text
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    
    // Simple fingerprint: hash of sorted word set
    const words = new Set(normalized.split(' '));
    const sortedWords = Array.from(words).sort().join(' ');
    
    // TODO: Implement proper simhash/minhash
    return this.simpleHash(sortedWords).toString(16).padStart(16, '0').substring(0, 16);
  }

  /**
   * Simple non-cryptographic hash function
   * @private
   */
  private static simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Calculate Jaccard similarity between two text fingerprints
   */
  static calculateSimilarity(text1: string, text2: string): number {
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));
    
    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }
}

// ============ Idempotency Service ============

export interface IdempotencyRecord {
  key: string;
  requestHash: string;
  responseData?: unknown;
  createdAt: Date;
  expiresAt: Date;
}

export class IdempotencyService {
  private static readonly DEFAULT_TTL = 24 * 3600; // 24 hours

  /**
   * Generate idempotency key hash
   */
  static generateHash(key: string, requestBody: unknown): string {
    const data = JSON.stringify({ key, body: requestBody });
    // Simple hash for idempotency (non-cryptographic is sufficient)
    return this.simpleHash(data);
  }

  /**
   * Simple non-cryptographic hash function
   * @private
   */
  private static simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Create idempotency record for storage
   */
  static createRecord(
    key: string,
    requestBody: unknown,
    responseData?: unknown,
    ttl = this.DEFAULT_TTL
  ): IdempotencyRecord {
    const now = new Date();
    return {
      key,
      requestHash: this.generateHash(key, requestBody),
      responseData,
      createdAt: now,
      expiresAt: new Date(now.getTime() + ttl * 1000),
    };
  }

  /**
   * Validate idempotency: same key must have same request body
   */
  static validateIdempotency(
    stored: IdempotencyRecord,
    currentKey: string,
    currentRequestBody: unknown
  ): { valid: boolean; conflict: boolean } {
    if (stored.key !== currentKey) {
      return { valid: false, conflict: false };
    }
    
    const currentHash = this.generateHash(currentKey, currentRequestBody);
    if (stored.requestHash !== currentHash) {
      // Same key, different request = conflict
      return { valid: false, conflict: true };
    }
    
    // Same key, same request = valid replay
    return { valid: true, conflict: false };
  }
}
