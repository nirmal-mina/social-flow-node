import type { Post, User, Comment, Reaction } from '../entities/index.js';

// Repository Interfaces (Ports)

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByHandle(handle: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User>;
  update(id: string, data: Partial<User>): Promise<User>;
  delete(id: string): Promise<void>;
  incrementFollowersCount(id: string, delta: number): Promise<void>;
  incrementFollowingCount(id: string, delta: number): Promise<void>;
}

export interface PostRepository {
  findById(id: string): Promise<Post | null>;
  findByAuthor(authorId: string, cursor?: string, limit?: number): Promise<Post[]>;
  create(post: Omit<Post, 'id' | 'createdAt' | 'updatedAt'>): Promise<Post>;
  update(id: string, data: Partial<Post>): Promise<Post>;
  delete(id: string): Promise<void>;
  incrementLikeCount(id: string, delta: number): Promise<void>;
  incrementCommentCount(id: string, delta: number): Promise<void>;
  incrementViewCount(id: string, delta: number): Promise<void>;
  incrementShareCount(id: string, delta: number): Promise<void>;
  updateModerationStatus(id: string, status: string): Promise<void>;
}

export interface CommentRepository {
  findById(id: string): Promise<Comment | null>;
  findByPost(postId: string, cursor?: string, limit?: number): Promise<Comment[]>;
  findReplies(commentId: string, limit?: number): Promise<Comment[]>;
  create(comment: Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Comment>;
  update(id: string, data: Partial<Comment>): Promise<Comment>;
  delete(id: string): Promise<void>;
  incrementLikeCount(id: string, delta: number): Promise<void>;
  incrementReplyCount(id: string, delta: number): Promise<void>;
}

export interface FollowRepository {
  follow(followerId: string, followingId: string): Promise<void>;
  unfollow(followerId: string, followingId: string): Promise<void>;
  isFollowing(followerId: string, followingId: string): Promise<boolean>;
  getFollowers(userId: string, cursor?: string, limit?: number): Promise<string[]>;
  getFollowing(userId: string, cursor?: string, limit?: number): Promise<string[]>;
  getFollowersCount(userId: string): Promise<number>;
  getFollowingCount(userId: string): Promise<number>;
}

export interface ReactionRepository {
  addReaction(reaction: Reaction): Promise<void>;
  removeReaction(userId: string, postId: string, commentId?: string): Promise<void>;
  getUserReaction(userId: string, postId: string, commentId?: string): Promise<Reaction | null>;
  getReactionCounts(postId: string): Promise<Record<string, number>>;
}

export interface TimelineRepository {
  addToTimeline(userId: string, postId: string, score: number): Promise<void>;
  getTimeline(userId: string, cursor?: string, limit?: number): Promise<string[]>;
  removeFromTimeline(userId: string, postId: string): Promise<void>;
  clearTimeline(userId: string): Promise<void>;
}

export interface NotificationRepository {
  create(notification: Omit<import('../entities/index.js').Notification, 'id' | 'createdAt'>): Promise<import('../entities/index.js').Notification>;
  findByUser(userId: string, cursor?: string, limit?: number): Promise<import('../entities/index.js').Notification[]>;
  markAsRead(id: string): Promise<void>;
  markAllAsRead(userId: string): Promise<void>;
  getUnreadCount(userId: string): Promise<number>;
  delete(id: string): Promise<void>;
}

// Storage Interface (Port)
export interface StorageService {
  generateUploadUrl(key: string, contentType: string, expiresIn?: number): Promise<string>;
  generateDownloadUrl(key: string, expiresIn?: number): Promise<string>;
  uploadFile(key: string, buffer: Buffer, contentType: string): Promise<void>;
  deleteFile(key: string): Promise<void>;
  copyFile(sourceKey: string, destKey: string): Promise<void>;
  fileExists(key: string): Promise<boolean>;
}

// Cache Interface (Port)
export interface CacheService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl?: number): Promise<void>;
  delete(key: string): Promise<void>;
  deletePattern(pattern: string): Promise<void>;
  increment(key: string, delta?: number): Promise<number>;
  decrement(key: string, delta?: number): Promise<number>;
  exists(key: string): Promise<boolean>;
}

// Queue Interface (Port)
export interface QueueService {
  sendMessage(queueUrl: string, message: unknown, delaySeconds?: number): Promise<string>;
  sendMessageBatch(queueUrl: string, messages: unknown[]): Promise<void>;
  receiveMessages(queueUrl: string, maxMessages?: number): Promise<QueueMessage[]>;
  deleteMessage(queueUrl: string, receiptHandle: string): Promise<void>;
  changeMessageVisibility(queueUrl: string, receiptHandle: string, timeout: number): Promise<void>;
}

export interface QueueMessage {
  id: string;
  body: string;
  receiptHandle: string;
  attributes?: Record<string, string>;
}

// Pub/Sub Interface (Port)
export interface PubSubService {
  publish(topicArn: string, message: unknown, attributes?: Record<string, string>): Promise<string>;
  publishBatch(topicArn: string, messages: Array<{ message: unknown; attributes?: Record<string, string> }>): Promise<void>;
}

// Search Interface (Port)
export interface SearchService {
  indexPost(post: Post): Promise<void>;
  indexUser(user: User): Promise<void>;
  indexBatch(documents: Array<{ index: string; id: string; document: unknown }>): Promise<void>;
  searchPosts(query: string, filters?: SearchFilters, cursor?: string, limit?: number): Promise<import('../entities/index.js').SearchResult<Post>>;
  searchUsers(query: string, cursor?: string, limit?: number): Promise<import('../entities/index.js').SearchResult<User>>;
  autocomplete(query: string, field: string): Promise<string[]>;
  deleteDocument(index: string, id: string): Promise<void>;
}

export interface SearchFilters {
  authorId?: string;
  hashtags?: string[];
  dateFrom?: Date;
  dateTo?: Date;
  hasVideo?: boolean;
  hasImage?: boolean;
}

// ============================================================================
// EXTENDED ENTITY REPOSITORIES
// ============================================================================

import type {
  Session,
  FollowRequest,
  Playlist,
  WatchHistoryEntry,
  BillingEvent,
  AbuseReport,
  RecommendationSnapshot,
  APIKey,
  Device,
  ModerationFlag,
  ContentTombstone,
  SubscriptionPlan,
} from '../entities/extended.js';

/**
 * Session Repository
 * Manages user authentication sessions with JWT tokens
 */
export interface SessionRepository {
  findById(id: string): Promise<Session | null>;
  findByUserId(userId: string, limit?: number): Promise<Session[]>;
  findByJti(jti: string): Promise<Session | null>;
  create(session: Session): Promise<void>;
  updateLastSeen(id: string): Promise<void>;
  revoke(id: string): Promise<void>;
  revokeAll(userId: string): Promise<void>;
  cleanupExpired(): Promise<number>; // Returns count of deleted sessions
}

/**
 * Follow Request Repository
 * Manages follow requests for private accounts
 */
export interface FollowRequestRepository {
  findById(id: string): Promise<FollowRequest | null>;
  findPendingForUser(userId: string, cursor?: string, limit?: number): Promise<FollowRequest[]>;
  findPendingFromUser(followerId: string): Promise<FollowRequest[]>;
  findRequest(followerId: string, followingId: string): Promise<FollowRequest | null>;
  create(request: FollowRequest): Promise<void>;
  approve(id: string): Promise<FollowRequest>;
  reject(id: string): Promise<FollowRequest>;
  delete(id: string): Promise<void>;
}

/**
 * Playlist Repository
 * Manages user-created video playlists with ordering
 */
export interface PlaylistRepository {
  findById(id: string): Promise<Playlist | null>;
  findByUserId(userId: string, cursor?: string, limit?: number): Promise<Playlist[]>;
  findByVideoId(videoId: string): Promise<Playlist[]>; // Find playlists containing video
  create(playlist: Playlist): Promise<void>;
  update(id: string, data: Partial<Playlist>): Promise<Playlist>;
  addVideo(id: string, videoId: string, position?: number): Promise<Playlist>;
  removeVideo(id: string, videoId: string): Promise<Playlist>;
  reorderVideos(id: string, videoIds: string[]): Promise<Playlist>;
  delete(id: string): Promise<void>;
}

/**
 * Watch History Repository
 * Tracks video watch progress and completion
 */
export interface WatchHistoryRepository {
  findByUserId(userId: string, cursor?: string, limit?: number): Promise<WatchHistoryEntry[]>;
  findByVideoId(videoId: string, limit?: number): Promise<WatchHistoryEntry[]>;
  findEntry(userId: string, videoId: string): Promise<WatchHistoryEntry | null>;
  recordWatch(entry: WatchHistoryEntry): Promise<void>;
  updateProgress(userId: string, videoId: string, lastPosition: number): Promise<void>;
  getCompletedVideos(userId: string, limit?: number): Promise<string[]>; // Returns video IDs
  delete(userId: string, videoId: string): Promise<void>;
  clearHistory(userId: string): Promise<void>;
}

/**
 * Billing Event Repository
 * Tracks subscription and payment events
 */
export interface BillingEventRepository {
  findById(id: string): Promise<BillingEvent | null>;
  findByUserId(userId: string, cursor?: string, limit?: number): Promise<BillingEvent[]>;
  findByType(userId: string, type: BillingEvent['type']): Promise<BillingEvent[]>;
  findByExternalId(externalId: string): Promise<BillingEvent | null>;
  create(event: BillingEvent): Promise<void>;
  getRevenueTotal(userId: string): Promise<number>; // Sum of all PAYMENT_SUCCESS amounts
}

/**
 * Abuse Report Repository
 * Manages user-reported content violations
 */
export interface AbuseReportRepository {
  findById(id: string): Promise<AbuseReport | null>;
  findByContentId(contentId: string): Promise<AbuseReport[]>;
  findByReporter(reporterId: string, cursor?: string, limit?: number): Promise<AbuseReport[]>;
  findPendingQueue(limit?: number): Promise<AbuseReport[]>;
  findByStatus(status: AbuseReport['status'], cursor?: string, limit?: number): Promise<AbuseReport[]>;
  create(report: AbuseReport): Promise<void>;
  startReview(id: string, reviewerId: string): Promise<AbuseReport>;
  resolve(id: string, resolution: string): Promise<AbuseReport>;
  dismiss(id: string, reason: string): Promise<AbuseReport>;
}

/**
 * Recommendation Snapshot Repository
 * Caches personalized recommendations with TTL
 */
export interface RecommendationSnapshotRepository {
  findByUserId(userId: string): Promise<RecommendationSnapshot | null>;
  save(snapshot: RecommendationSnapshot): Promise<void>;
  deleteExpired(): Promise<number>; // Cleanup job, returns count deleted
  delete(userId: string): Promise<void>;
}

/**
 * API Key Repository
 * Manages API keys for third-party integrations
 */
export interface APIKeyRepository {
  findById(id: string): Promise<APIKey | null>;
  findByKeyHash(keyHash: string): Promise<APIKey | null>;
  findByUserId(userId: string): Promise<APIKey[]>;
  create(apiKey: APIKey): Promise<void>;
  updateLastUsed(id: string): Promise<void>;
  revoke(id: string): Promise<void>;
  deleteExpired(): Promise<number>; // Cleanup job
}

/**
 * Device Repository
 * Manages user devices for push notifications
 */
export interface DeviceRepository {
  findById(id: string): Promise<Device | null>;
  findByUserId(userId: string): Promise<Device[]>;
  findByToken(pushToken: string): Promise<Device | null>;
  register(device: Device): Promise<void>;
  updateEndpoint(id: string, endpointArn: string): Promise<void>;
  deactivate(id: string): Promise<void>;
  delete(id: string): Promise<void>;
  cleanupInactive(daysSinceLastSeen: number): Promise<number>;
}

/**
 * Moderation Flag Repository
 * Tracks automated and manual content moderation flags
 */
export interface ModerationFlagRepository {
  findById(id: string): Promise<ModerationFlag | null>;
  findByContentId(contentId: string): Promise<ModerationFlag[]>;
  findQueueBySeverity(severity: ModerationFlag['severity'], limit?: number): Promise<ModerationFlag[]>;
  findPendingQueue(cursor?: string, limit?: number): Promise<ModerationFlag[]>;
  create(flag: ModerationFlag): Promise<void>;
  resolve(id: string, resolution: string, reviewerId: string): Promise<ModerationFlag>;
  escalate(id: string, newSeverity: ModerationFlag['severity']): Promise<ModerationFlag>;
}

/**
 * Content Tombstone Repository
 * Tracks deleted content with retention period
 */
export interface ContentTombstoneRepository {
  findByContentId(contentId: string): Promise<ContentTombstone | null>;
  exists(contentId: string): Promise<boolean>;
  create(tombstone: ContentTombstone): Promise<void>;
  cleanupExpired(): Promise<number>; // TTL cleanup, returns count deleted
}

/**
 * Subscription Plan Repository
 * Manages available subscription tiers
 */
export interface SubscriptionPlanRepository {
  findById(id: string): Promise<SubscriptionPlan | null>;
  findByTier(tier: SubscriptionPlan['tier']): Promise<SubscriptionPlan[]>;
  findActive(): Promise<SubscriptionPlan[]>;
  create(plan: SubscriptionPlan): Promise<void>;
  update(id: string, data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan>;
}
