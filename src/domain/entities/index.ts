// Domain Entity: User
export interface User {
  readonly id: string;
  readonly handle: string;
  readonly email: string;
  displayName: string;
  bio?: string;
  avatarUrl?: string;
  followersCount: number;
  followingCount: number;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Domain Entity: Post
export interface Post {
  readonly id: string;
  readonly authorId: string;
  text: string;
  media: MediaAsset[];
  hashtags: string[];
  mentions: string[];
  likeCount: number;
  commentCount: number;
  viewCount: number;
  shareCount: number;
  visibility: PostVisibility;
  moderationStatus: ModerationStatus;
  createdAt: Date;
  updatedAt: Date;
}

// Domain Entity: Comment
export interface Comment {
  readonly id: string;
  readonly postId: string;
  readonly authorId: string;
  readonly parentCommentId?: string;
  text: string;
  likeCount: number;
  replyCount: number;
  createdAt: Date;
  updatedAt: Date;
}

// Domain Entity: VideoJob
export interface VideoJob {
  readonly id: string;
  readonly userId: string;
  readonly postId: string;
  s3Key: string;
  status: VideoJobStatus;
  mediaConvertJobId?: string;
  outputVariants: VideoVariant[];
  thumbnailUrls: string[];
  duration?: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

// Domain Entity: LiveStream
export interface LiveStream {
  readonly id: string;
  readonly userId: string;
  readonly channelArn: string;
  title: string;
  description?: string;
  streamKey: string;
  playbackUrl: string;
  status: LiveStreamStatus;
  viewerCount: number;
  chatEnabled: boolean;
  recordingEnabled: boolean;
  startedAt?: Date;
  endedAt?: Date;
  createdAt: Date;
}

// Domain Entity: Notification
export interface Notification {
  readonly id: string;
  readonly userId: string;
  type: NotificationType;
  actorId?: string;
  resourceId?: string;
  resourceType?: string;
  title: string;
  message: string;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

// Domain Entity: Follow Relationship
export interface Follow {
  readonly followerId: string;
  readonly followingId: string;
  createdAt: Date;
}

// Domain Entity: Reaction
export interface Reaction {
  readonly userId: string;
  readonly postId: string;
  readonly commentId?: string;
  type: ReactionType;
  createdAt: Date;
}

// Value Objects
export interface MediaAsset {
  readonly id: string;
  type: MediaType;
  url: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  duration?: number;
  variants?: VideoVariant[];
}

export interface VideoVariant {
  quality: VideoQuality;
  url: string;
  codec: string;
  bitrate: number;
  width: number;
  height: number;
}

export interface TimelineEntry {
  readonly postId: string;
  readonly authorId: string;
  score: number;
  insertedAt: Date;
}

export interface SearchResult<T> {
  items: T[];
  total: number;
  cursor?: string;
  aggregations?: Record<string, unknown>;
}

// Enums
export enum PostVisibility {
  PUBLIC = 'PUBLIC',
  FOLLOWERS = 'FOLLOWERS',
  PRIVATE = 'PRIVATE',
}

export enum ModerationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  FLAGGED = 'FLAGGED',
  REJECTED = 'REJECTED',
}

export enum VideoJobStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum LiveStreamStatus {
  IDLE = 'IDLE',
  LIVE = 'LIVE',
  ENDED = 'ENDED',
}

export enum NotificationType {
  LIKE = 'LIKE',
  COMMENT = 'COMMENT',
  MENTION = 'MENTION',
  FOLLOW = 'FOLLOW',
  REPLY = 'REPLY',
  VIDEO_READY = 'VIDEO_READY',
  LIVE_STREAM_STARTED = 'LIVE_STREAM_STARTED',
  MODERATION_ACTION = 'MODERATION_ACTION',
}

export enum ReactionType {
  LIKE = 'LIKE',
  LOVE = 'LOVE',
  LAUGH = 'LAUGH',
  WOW = 'WOW',
  SAD = 'SAD',
  ANGRY = 'ANGRY',
}

export enum MediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  GIF = 'GIF',
}

export enum VideoQuality {
  QUALITY_240P = '240p',
  QUALITY_360P = '360p',
  QUALITY_480P = '480p',
  QUALITY_720P = '720p',
  QUALITY_1080P = '1080p',
  QUALITY_1440P = '1440p',
  QUALITY_2160P = '4K',
}
