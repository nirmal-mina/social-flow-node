# API Endpoints - Complete Reference

## Table of Contents

1. [Overview](#overview)
2. [GraphQL API](#graphql-api)
3. [REST API](#rest-api)
4. [WebSocket API](#websocket-api)
5. [Authentication](#authentication)
6. [Rate Limiting](#rate-limiting)
7. [Error Handling](#error-handling)
8. [Testing APIs](#testing-apis)

---

## Overview

Social Flow exposes three types of APIs:

1. **GraphQL API** (AppSync) - Primary API for all data operations
2. **REST API** (API Gateway + Lambda) - Media workflows, webhooks, admin
3. **WebSocket API** - Real-time features (chat, notifications, presence)

### Base URLs

```
Production:
- GraphQL: https://XXXXX.appsync-api.us-east-1.amazonaws.com/graphql
- REST:    https://XXXXX.execute-api.us-east-1.amazonaws.com/prod
- WebSocket: wss://XXXXX.execute-api.us-east-1.amazonaws.com/prod

Staging:
- GraphQL: https://XXXXX.appsync-api.us-east-1.amazonaws.com/graphql
- REST:    https://XXXXX.execute-api.us-east-1.amazonaws.com/staging
- WebSocket: wss://XXXXX.execute-api.us-east-1.amazonaws.com/staging

Development:
- GraphQL: https://XXXXX.appsync-api.us-east-1.amazonaws.com/graphql
- REST:    https://XXXXX.execute-api.us-east-1.amazonaws.com/dev
- WebSocket: wss://XXXXX.execute-api.us-east-1.amazonaws.com/dev
```

---

## GraphQL API

### Endpoint

```
POST https://[api-id].appsync-api.[region].amazonaws.com/graphql
```

### Operations Summary

```
Total Operations: 50+
├── Queries: 20+
├── Mutations: 25+
└── Subscriptions: 5+
```

### Queries (Read Operations)

#### User Queries

```graphql
# Get current authenticated user
query GetMe {
  me {
    id
    username
    email
    displayName
    bio
    avatarUrl
    isVerified
    followerCount
    followingCount
    postCount
    createdAt
  }
}

# Get user by ID
query GetUser($id: ID!) {
  user(id: $id) {
    id
    username
    displayName
    bio
    avatarUrl
    isVerified
    followerCount
    followingCount
    isFollowing
    isFollowedBy
    isBlocked
  }
}

# Search users
query SearchUsers($query: String!, $first: Int, $after: String) {
  searchUsers(query: $query, first: $first, after: $after) {
    edges {
      node {
        id
        username
        displayName
        avatarUrl
        isVerified
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

# Get user's followers
query GetFollowers($userId: ID!, $first: Int, $after: String) {
  user(id: $userId) {
    followers(first: $first, after: $after) {
      edges {
        node {
          id
          username
          displayName
          avatarUrl
        }
        cursor
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
}

# Get user's following
query GetFollowing($userId: ID!, $first: Int, $after: String) {
  user(id: $userId) {
    following(first: $first, after: $after) {
      edges {
        node {
          id
          username
          displayName
          avatarUrl
        }
        cursor
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}
```

#### Post Queries

```graphql
# Get post by ID
query GetPost($id: ID!) {
  post(id: $id) {
    id
    content
    author {
      id
      username
      displayName
      avatarUrl
    }
    media {
      id
      type
      url
      thumbnailUrl
      width
      height
    }
    likeCount
    commentCount
    shareCount
    viewCount
    isLiked
    isBookmarked
    hashtags
    createdAt
    updatedAt
  }
}

# Get timeline/feed
query GetTimeline($first: Int, $after: String) {
  timeline(first: $first, after: $after) {
    edges {
      node {
        id
        content
        author {
          id
          username
          displayName
          avatarUrl
        }
        media {
          id
          type
          url
          thumbnailUrl
        }
        likeCount
        commentCount
        isLiked
        createdAt
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}

# Get trending posts
query GetTrendingPosts($first: Int, $after: String, $timeRange: TimeRange!) {
  trendingPosts(first: $first, after: $after, timeRange: $timeRange) {
    edges {
      node {
        id
        content
        author {
          username
          displayName
        }
        likeCount
        commentCount
        shareCount
        createdAt
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}

# Get posts by hashtag
query GetPostsByHashtag($hashtag: String!, $first: Int, $after: String) {
  postsByHashtag(hashtag: $hashtag, first: $first, after: $after) {
    edges {
      node {
        id
        content
        author {
          username
          displayName
        }
        media {
          type
          url
        }
        likeCount
        commentCount
        createdAt
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

# Search posts
query SearchPosts($query: String!, $first: Int, $after: String, $filters: PostSearchFilters) {
  searchPosts(query: $query, first: $first, after: $after, filters: $filters) {
    edges {
      node {
        id
        content
        author {
          username
          displayName
        }
        createdAt
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}
```

#### Comment Queries

```graphql
# Get comments for a post
query GetComments($postId: ID!, $first: Int, $after: String) {
  post(id: $postId) {
    comments(first: $first, after: $after) {
      edges {
        node {
          id
          content
          author {
            username
            displayName
            avatarUrl
          }
          likeCount
          replyCount
          isLiked
          createdAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
}

# Get replies to a comment
query GetReplies($commentId: ID!, $first: Int, $after: String) {
  comment(id: $commentId) {
    replies(first: $first, after: $after) {
      edges {
        node {
          id
          content
          author {
            username
            displayName
          }
          likeCount
          createdAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}
```

#### Video Queries

```graphql
# Get video by ID
query GetVideo($id: ID!) {
  video(id: $id) {
    id
    title
    description
    author {
      username
      displayName
      avatarUrl
    }
    url
    hlsUrl
    dashUrl
    thumbnailUrl
    duration
    viewCount
    likeCount
    commentCount
    status
    createdAt
  }
}

# Get video feed
query GetVideoFeed($first: Int, $after: String) {
  videoFeed(first: $first, after: $after) {
    edges {
      node {
        id
        title
        description
        author {
          username
          displayName
        }
        thumbnailUrl
        duration
        viewCount
        likeCount
        createdAt
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}

# Get recommended videos
query GetRecommendedVideos($first: Int) {
  recommendedVideos(first: $first) {
    edges {
      node {
        id
        title
        thumbnailUrl
        author {
          username
        }
        viewCount
      }
    }
  }
}
```

#### Livestream Queries

```graphql
# Get livestream by ID
query GetLivestream($id: ID!) {
  livestream(id: $id) {
    id
    title
    description
    streamer {
      username
      displayName
      avatarUrl
    }
    playbackUrl
    status
    viewerCount
    thumbnailUrl
    startedAt
    category
    tags
  }
}

# Get live streams (currently active)
query GetLiveStreams($first: Int, $after: String) {
  liveStreams(first: $first, after: $after, status: LIVE) {
    edges {
      node {
        id
        title
        streamer {
          username
          displayName
        }
        playbackUrl
        viewerCount
        thumbnailUrl
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

#### Notification Queries

```graphql
# Get user's notifications
query GetNotifications($first: Int, $after: String) {
  notifications(first: $first, after: $after) {
    edges {
      node {
        id
        type
        title
        body
        actor {
          username
          displayName
          avatarUrl
        }
        post {
          id
          content
        }
        isRead
        createdAt
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}

# Get unread notification count
query GetUnreadCount {
  unreadNotificationCount
}
```

#### Analytics Queries

```graphql
# Get dashboard metrics
query GetDashboardMetrics($timeRange: TimeRange!) {
  dashboardMetrics(timeRange: $timeRange) {
    totalViews
    totalLikes
    totalComments
    totalShares
    totalFollowers
    engagementRate
    topPosts {
      id
      content
      viewCount
    }
  }
}

# Get time series data
query GetTimeSeries($metric: String!, $startDate: DateTime!, $endDate: DateTime!) {
  timeSeries(metric: $metric, startDate: $startDate, endDate: $endDate) {
    timestamp
    value
  }
}
```

### Mutations (Write Operations)

#### Authentication Mutations

```graphql
# Register new user
mutation Register($input: RegisterInput!) {
  register(input: $input) {
    user {
      id
      username
      email
    }
    accessToken
    refreshToken
  }
}

# Login
mutation Login($input: LoginInput!) {
  login(input: $input) {
    user {
      id
      username
      email
    }
    accessToken
    refreshToken
  }
}

# Refresh access token
mutation RefreshToken($refreshToken: String!) {
  refreshToken(refreshToken: $refreshToken) {
    accessToken
    refreshToken
  }
}

# Logout
mutation Logout {
  logout {
    success
  }
}
```

#### User Mutations

```graphql
# Update profile
mutation UpdateProfile($input: UpdateProfileInput!) {
  updateProfile(input: $input) {
    id
    username
    displayName
    bio
    avatarUrl
    updatedAt
  }
}

# Follow user
mutation FollowUser($userId: ID!) {
  followUser(userId: $userId) {
    success
    user {
      id
      isFollowing
      followerCount
    }
  }
}

# Unfollow user
mutation UnfollowUser($userId: ID!) {
  unfollowUser(userId: $userId) {
    success
    user {
      id
      isFollowing
      followerCount
    }
  }
}

# Block user
mutation BlockUser($userId: ID!) {
  blockUser(userId: $userId) {
    success
  }
}

# Update notification preferences
mutation UpdateNotificationPreferences($input: NotificationPreferencesInput!) {
  updateNotificationPreferences(input: $input) {
    email
    push
    sms
    inApp
  }
}
```

#### Post Mutations

```graphql
# Create post
mutation CreatePost($input: CreatePostInput!) {
  createPost(input: $input) {
    id
    content
    author {
      username
    }
    media {
      id
      type
      url
    }
    createdAt
  }
}

# Update post
mutation UpdatePost($id: ID!, $input: UpdatePostInput!) {
  updatePost(id: $id, input: $input) {
    id
    content
    updatedAt
  }
}

# Delete post
mutation DeletePost($id: ID!) {
  deletePost(id: $id) {
    success
  }
}

# Like post
mutation LikePost($postId: ID!) {
  likePost(postId: $postId) {
    success
    post {
      id
      likeCount
      isLiked
    }
  }
}

# Unlike post
mutation UnlikePost($postId: ID!) {
  unlikePost(postId: $postId) {
    success
    post {
      id
      likeCount
      isLiked
    }
  }
}

# Bookmark post
mutation BookmarkPost($postId: ID!) {
  bookmarkPost(postId: $postId) {
    success
    post {
      id
      isBookmarked
    }
  }
}

# Share/repost
mutation SharePost($postId: ID!, $comment: String) {
  sharePost(postId: $postId, comment: $comment) {
    id
    content
    originalPost {
      id
      content
      author {
        username
      }
    }
  }
}
```

#### Comment Mutations

```graphql
# Create comment
mutation CreateComment($input: CreateCommentInput!) {
  createComment(input: $input) {
    id
    content
    author {
      username
    }
    post {
      id
      commentCount
    }
    createdAt
  }
}

# Update comment
mutation UpdateComment($id: ID!, $content: String!) {
  updateComment(id: $id, content: $content) {
    id
    content
    updatedAt
  }
}

# Delete comment
mutation DeleteComment($id: ID!) {
  deleteComment(id: $id) {
    success
  }
}

# Like comment
mutation LikeComment($commentId: ID!) {
  likeComment(commentId: $commentId) {
    success
    comment {
      id
      likeCount
      isLiked
    }
  }
}
```

#### Video Mutations

```graphql
# Initiate video upload (returns presigned URL)
mutation InitiateVideoUpload($input: InitiateVideoUploadInput!) {
  initiateVideoUpload(input: $input) {
    videoId
    uploadUrl
    uploadFields
  }
}

# Finalize video upload (starts processing)
mutation FinalizeVideoUpload($videoId: ID!) {
  finalizeVideoUpload(videoId: $videoId) {
    id
    status
  }
}

# Update video metadata
mutation UpdateVideo($id: ID!, $input: UpdateVideoInput!) {
  updateVideo(id: $id, input: $input) {
    id
    title
    description
    updatedAt
  }
}

# Delete video
mutation DeleteVideo($id: ID!) {
  deleteVideo(id: $id) {
    success
  }
}
```

#### Livestream Mutations

```graphql
# Create livestream
mutation CreateLivestream($input: CreateLivestreamInput!) {
  createLivestream(input: $input) {
    id
    title
    streamKey
    ingestUrl
    playbackUrl
    status
  }
}

# Start livestream
mutation StartLivestream($id: ID!) {
  startLivestream(id: $id) {
    id
    status
    startedAt
  }
}

# End livestream
mutation EndLivestream($id: ID!) {
  endLivestream(id: $id) {
    id
    status
    endedAt
  }
}

# Send chat message
mutation SendChatMessage($livestreamId: ID!, $message: String!) {
  sendChatMessage(livestreamId: $livestreamId, message: $message) {
    id
    message
    sender {
      username
    }
    timestamp
  }
}
```

#### Subscription Mutations

```graphql
# Create subscription
mutation CreateSubscription($planId: ID!, $paymentMethodId: ID!) {
  createSubscription(planId: $planId, paymentMethodId: $paymentMethodId) {
    id
    plan {
      name
      price
    }
    status
    currentPeriodEnd
  }
}

# Cancel subscription
mutation CancelSubscription($id: ID!) {
  cancelSubscription(id: $id) {
    id
    status
    cancelAt
  }
}

# Update payment method
mutation UpdatePaymentMethod($subscriptionId: ID!, $paymentMethodId: ID!) {
  updatePaymentMethod(subscriptionId: $subscriptionId, paymentMethodId: $paymentMethodId) {
    success
  }
}
```

### Subscriptions (Real-time Updates)

```graphql
# Subscribe to new posts in timeline
subscription OnNewPost {
  onNewPost {
    id
    content
    author {
      username
      displayName
      avatarUrl
    }
    createdAt
  }
}

# Subscribe to notifications
subscription OnNotification {
  onNotification {
    id
    type
    title
    body
    actor {
      username
    }
    createdAt
  }
}

# Subscribe to comment on a post
subscription OnNewComment($postId: ID!) {
  onNewComment(postId: $postId) {
    id
    content
    author {
      username
    }
    createdAt
  }
}

# Subscribe to livestream chat
subscription OnChatMessage($livestreamId: ID!) {
  onChatMessage(livestreamId: $livestreamId) {
    id
    message
    sender {
      username
    }
    timestamp
  }
}

# Subscribe to livestream viewer count
subscription OnViewerCountUpdate($livestreamId: ID!) {
  onViewerCountUpdate(livestreamId: $livestreamId) {
    livestreamId
    viewerCount
  }
}
```

---

## REST API

### Media Endpoints

#### Initiate Video Upload

```
POST /media/upload-url
```

**Request:**

```json
{
  "filename": "video.mp4",
  "contentType": "video/mp4",
  "fileSize": 104857600
}
```

**Response:**

```json
{
  "videoId": "01HXXX",
  "uploadUrl": "https://s3.amazonaws.com/...",
  "uploadFields": {
    "key": "videos/01HXXX/original.mp4",
    "AWSAccessKeyId": "...",
    "policy": "...",
    "signature": "..."
  }
}
```

#### Get Video Status

```
GET /media/:videoId/status
```

**Response:**

```json
{
  "videoId": "01HXXX",
  "status": "PROCESSING",
  "progress": 75,
  "renditions": [
    {
      "quality": "1080p",
      "status": "COMPLETE",
      "url": "https://cdn.socialflow.com/videos/01HXXX/1080p.m3u8"
    },
    {
      "quality": "720p",
      "status": "COMPLETE",
      "url": "https://cdn.socialflow.com/videos/01HXXX/720p.m3u8"
    },
    {
      "quality": "480p",
      "status": "PROCESSING",
      "progress": 50
    }
  ]
}
```

#### MediaConvert Callback

```
POST /media/transcode/callback
```

**Request (from MediaConvert):**

```json
{
  "jobId": "1234567890",
  "status": "COMPLETE",
  "videoId": "01HXXX",
  "outputs": [
    {
      "quality": "1080p",
      "url": "s3://bucket/videos/01HXXX/1080p.m3u8"
    }
  ]
}
```

### Live Streaming Endpoints

#### Create Channel

```
POST /live/channels
```

**Request:**

```json
{
  "title": "My Live Stream",
  "description": "Live coding session",
  "category": "technology",
  "tags": ["coding", "tutorial"]
}
```

**Response:**

```json
{
  "id": "channel-id",
  "title": "My Live Stream",
  "streamKey": "sk_live_xxxxxxxxxxxxx",
  "ingestUrl": "rtmps://xxx.global-contribute.live-video.net:443/app/",
  "playbackUrl": "https://xxx.us-east-1.playback.live-video.net/api/video/v1/us-east-1.xxx.channel.xxx.m3u8",
  "status": "CREATED"
}
```

#### Start Stream

```
POST /live/channels/:id/start
```

**Response:**

```json
{
  "id": "channel-id",
  "status": "LIVE",
  "startedAt": "2024-01-15T10:30:00Z"
}
```

#### End Stream

```
POST /live/channels/:id/end
```

**Response:**

```json
{
  "id": "channel-id",
  "status": "ENDED",
  "endedAt": "2024-01-15T12:30:00Z",
  "duration": 7200
}
```

#### Get Channel Details

```
GET /live/channels/:id
```

**Response:**

```json
{
  "id": "channel-id",
  "title": "My Live Stream",
  "streamer": {
    "id": "user-id",
    "username": "streamer123"
  },
  "playbackUrl": "https://...",
  "status": "LIVE",
  "viewerCount": 523,
  "startedAt": "2024-01-15T10:30:00Z"
}
```

### Admin Endpoints

#### Health Check

```
GET /admin/health
```

**Response:**

```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:00:00Z",
  "services": {
    "dynamodb": "healthy",
    "redis": "healthy",
    "opensearch": "healthy",
    "s3": "healthy"
  },
  "version": "1.0.0"
}
```

#### Platform Metrics

```
GET /admin/metrics
```

**Response:**

```json
{
  "timestamp": "2024-01-15T10:00:00Z",
  "metrics": {
    "activeUsers": 12453,
    "totalPosts": 1234567,
    "totalVideos": 45678,
    "activeLivestreams": 23,
    "requestsPerMinute": 5432,
    "avgResponseTime": 125
  }
}
```

---

## WebSocket API

### Connection

```
wss://[api-id].execute-api.[region].amazonaws.com/[stage]
```

### Connection Flow

```
Client                          Server
  |                               |
  |------- Connect -------------->|
  |<---- Connection ACK ----------|
  |                               |
  |------- Authenticate --------->|
  |<---- Auth Success ------------|
  |                               |
  |------- Subscribe Topic ------>|
  |<---- Subscription ACK --------|
  |                               |
  |<---- Real-time Updates -------|
  |<---- Real-time Updates -------|
  |                               |
  |------- Disconnect ----------->|
```

### Message Format

**Client -> Server:**

```json
{
  "action": "subscribe",
  "topic": "notifications",
  "userId": "user-123"
}
```

**Server -> Client:**

```json
{
  "type": "notification",
  "data": {
    "id": "notif-123",
    "type": "LIKE",
    "actor": {
      "username": "user456"
    },
    "post": {
      "id": "post-789"
    },
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### Topics

- `notifications` - User notifications
- `chat:{livestreamId}` - Livestream chat
- `presence` - Online presence updates
- `timeline` - New posts in timeline

---

## Authentication

### Methods

1. **JWT Bearer Token**
2. **API Key** (development only)
3. **AWS IAM** (service-to-service)

### JWT Authentication

**Headers:**

```
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Example:**

```powershell
curl -X POST https://api.socialflow.com/graphql `
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." `
  -H "Content-Type: application/json" `
  -d '{"query":"query { me { id username } }"}'
```

### Token Refresh

When access token expires (15 minutes):

```graphql
mutation RefreshToken($refreshToken: String!) {
  refreshToken(refreshToken: $refreshToken) {
    accessToken
    refreshToken
  }
}
```

---

## Rate Limiting

### Limits

| Endpoint Type | Authenticated | Anonymous |
|--------------|---------------|-----------|
| GraphQL Queries | 1000/hour | 100/hour |
| GraphQL Mutations | 500/hour | 50/hour |
| REST API | 1000/hour | 100/hour |
| Media Upload | 50/hour | 10/hour |

### Rate Limit Headers

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1705320000
```

### Rate Limit Exceeded

**Response:**

```json
{
  "error": "Rate limit exceeded",
  "code": "RATE_LIMIT_EXCEEDED",
  "retryAfter": 3600
}
```

---

## Error Handling

### Error Response Format

```json
{
  "errors": [
    {
      "message": "Post not found",
      "code": "NOT_FOUND",
      "path": ["post"],
      "locations": [{"line": 2, "column": 3}]
    }
  ]
}
```

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `UNAUTHENTICATED` | 401 | Missing or invalid authentication |
| `UNAUTHORIZED` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 400 | Invalid input |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Server error |

---

## Testing APIs

### Using cURL

```powershell
# GraphQL Query
curl -X POST https://api.socialflow.com/graphql `
  -H "Authorization: Bearer $ACCESS_TOKEN" `
  -H "Content-Type: application/json" `
  -d '{\"query\":\"query { me { id username } }\"}'

# REST API
curl https://api.socialflow.com/admin/health

# With authentication
curl -H "Authorization: Bearer $ACCESS_TOKEN" `
  https://api.socialflow.com/media/video-123/status
```

### Using PowerShell

```powershell
# GraphQL Query
$headers = @{
    "Authorization" = "Bearer $accessToken"
    "Content-Type" = "application/json"
}

$body = @{
    query = "query { me { id username email } }"
} | ConvertTo-Json

Invoke-RestMethod -Uri "https://api.socialflow.com/graphql" `
    -Method Post `
    -Headers $headers `
    -Body $body

# REST API
Invoke-RestMethod -Uri "https://api.socialflow.com/admin/health"
```

### Using Postman

1. Import GraphQL schema
2. Set environment variables
3. Add Authorization header
4. Send requests

### Using GraphiQL/Playground

Visit: `https://api.socialflow.com/graphql` (in browser)

---

## Summary

This document covers:

✅ **50+ GraphQL Operations** - Queries, mutations, subscriptions  
✅ **10+ REST Endpoints** - Media, livestream, admin  
✅ **WebSocket Real-time** - Notifications, chat, presence  
✅ **Authentication** - JWT, API keys, IAM  
✅ **Rate Limiting** - Per-endpoint limits  
✅ **Error Handling** - Standardized error codes  
✅ **Testing Examples** - cURL, PowerShell, Postman  

For more details, see:

- [GraphQL API Documentation](./GRAPHQL_API.md)
- [Authentication Guide](./SECURITY.md)
- [Testing Guide](./TESTING_COMMANDS.md)
