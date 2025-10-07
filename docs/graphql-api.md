# GraphQL API Documentation

This document provides comprehensive documentation for the Social Flow GraphQL API.

## Table of Contents

- [Authentication](#authentication)
- [Queries](#queries)
- [Mutations](#mutations)
- [Subscriptions](#subscriptions)
- [Types](#types)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)

## Authentication

All GraphQL requests require JWT authentication. Include your token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

Tokens can be obtained through the `/auth/login` REST endpoint or the `login` mutation.

## Queries

### User Queries

#### me
Get the currently authenticated user's profile.

```graphql
query {
  me {
    id
    username
    email
    displayName
    bio
    avatarUrl
    verified
    followerCount
    followingCount
    postCount
    createdAt
  }
}
```

#### user
Get a user by username or ID.

```graphql
query($username: String!) {
  user(username: $username) {
    id
    username
    displayName
    bio
    avatarUrl
    verified
    followerCount
    followingCount
    isFollowing
  }
}
```

#### searchUsers
Search for users by username or display name.

```graphql
query($query: String!, $limit: Int, $after: String) {
  searchUsers(query: $query, limit: $limit, after: $after) {
    edges {
      node {
        id
        username
        displayName
        avatarUrl
        verified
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

### Post Queries

#### post
Get a single post by ID.

```graphql
query($id: ID!) {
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
    createdAt
  }
}
```

#### feed
Get the personalized feed for the authenticated user.

```graphql
query($limit: Int, $after: String, $algorithm: FeedAlgorithm) {
  feed(limit: $limit, after: $after, algorithm: $algorithm) {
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
        }
        likeCount
        commentCount
        createdAt
      }
      cursor
      score
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

**Feed Algorithms:**
- `CHRONOLOGICAL` - Latest posts first
- `RECOMMENDED` - ML-powered recommendations
- `HYBRID` - Mix of chronological and recommended (default)

#### trending
Get trending posts.

```graphql
query($timeframe: TrendingTimeframe, $limit: Int) {
  trending(timeframe: $timeframe, limit: $limit) {
    id
    content
    author {
      username
      displayName
      avatarUrl
    }
    likeCount
    commentCount
    shareCount
    trendingScore
    createdAt
  }
}
```

**Timeframes:**
- `HOUR` - Last hour
- `DAY` - Last 24 hours
- `WEEK` - Last 7 days

#### searchPosts
Full-text search for posts.

```graphql
query($query: String!, $filters: SearchFilters, $limit: Int) {
  searchPosts(query: $query, filters: $filters, limit: $limit) {
    edges {
      node {
        id
        content
        author {
          username
          displayName
        }
        highlights {
          field
          snippet
        }
      }
      score
    }
    pageInfo {
      hasNextPage
      total
    }
  }
}
```

### Analytics Queries

#### userAnalytics
Get analytics for the authenticated user.

```graphql
query($startDate: DateTime!, $endDate: DateTime!) {
  userAnalytics(startDate: $startDate, endDate: $endDate) {
    totalViews
    totalLikes
    totalComments
    totalShares
    followerGrowth
    engagementRate
    topPosts {
      id
      content
      views
      likes
    }
    demographics {
      country
      userCount
    }
  }
}
```

## Mutations

### Authentication Mutations

#### register
Create a new user account.

```graphql
mutation($input: RegisterInput!) {
  register(input: $input) {
    token
    refreshToken
    user {
      id
      username
      email
      displayName
    }
  }
}
```

**Input:**
```typescript
{
  username: string;    // 3-30 chars, alphanumeric + underscore
  email: string;       // Valid email
  password: string;    // Min 8 chars
  displayName: string; // 1-100 chars
}
```

#### login
Authenticate a user.

```graphql
mutation($input: LoginInput!) {
  login(input: $input) {
    token
    refreshToken
    expiresIn
    user {
      id
      username
      email
    }
  }
}
```

### Post Mutations

#### createPost
Create a new post.

```graphql
mutation($input: CreatePostInput!) {
  createPost(input: $input) {
    id
    content
    media {
      id
      type
      url
      status
    }
    createdAt
  }
}
```

**Input:**
```typescript
{
  content: string;        // 1-5000 chars
  mediaIds?: string[];    // Array of uploaded media IDs
  visibility?: Visibility; // PUBLIC, FOLLOWERS, PRIVATE
  replyToId?: string;     // ID of post being replied to
}
```

#### updatePost
Update an existing post.

```graphql
mutation($id: ID!, $input: UpdatePostInput!) {
  updatePost(id: $id, input: $input) {
    id
    content
    updatedAt
  }
}
```

#### deletePost
Delete a post.

```graphql
mutation($id: ID!) {
  deletePost(id: $id) {
    success
    message
  }
}
```

#### likePost
Like a post.

```graphql
mutation($postId: ID!) {
  likePost(postId: $postId) {
    success
    likeCount
  }
}
```

#### unlikePost
Remove a like from a post.

```graphql
mutation($postId: ID!) {
  unlikePost(postId: $postId) {
    success
    likeCount
  }
}
```

#### createComment
Add a comment to a post.

```graphql
mutation($input: CreateCommentInput!) {
  createComment(input: $input) {
    id
    content
    author {
      username
      displayName
    }
    createdAt
  }
}
```

### User Mutations

#### updateProfile
Update user profile information.

```graphql
mutation($input: UpdateProfileInput!) {
  updateProfile(input: $input) {
    id
    displayName
    bio
    avatarUrl
    updatedAt
  }
}
```

**Input:**
```typescript
{
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  location?: string;
  website?: string;
}
```

#### followUser
Follow another user.

```graphql
mutation($userId: ID!) {
  followUser(userId: $userId) {
    success
    user {
      id
      isFollowing
      followerCount
    }
  }
}
```

#### unfollowUser
Unfollow a user.

```graphql
mutation($userId: ID!) {
  unfollowUser(userId: $userId) {
    success
    user {
      id
      isFollowing
      followerCount
    }
  }
}
```

### Subscription Mutations

#### subscribe
Subscribe to a premium plan.

```graphql
mutation($input: SubscribeInput!) {
  subscribe(input: $input) {
    subscription {
      id
      plan
      status
      currentPeriodEnd
    }
    paymentIntent {
      clientSecret
    }
  }
}
```

## Subscriptions

### Real-time Post Updates

#### postCreated
Subscribe to new posts in feed.

```graphql
subscription {
  postCreated {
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
```

#### postUpdated
Subscribe to post updates.

```graphql
subscription($postId: ID!) {
  postUpdated(postId: $postId) {
    id
    content
    likeCount
    commentCount
    updatedAt
  }
}
```

### Notification Subscriptions

#### notificationReceived
Subscribe to user notifications.

```graphql
subscription {
  notificationReceived {
    id
    type
    title
    message
    data
    read
    createdAt
  }
}
```

### Livestream Subscriptions

#### livestreamStarted
Subscribe to livestream events from followed users.

```graphql
subscription {
  livestreamStarted {
    id
    title
    streamer {
      username
      displayName
    }
    viewerCount
    startedAt
  }
}
```

## Types

### User
```graphql
type User {
  id: ID!
  username: String!
  email: String!
  displayName: String!
  bio: String
  avatarUrl: String
  coverUrl: String
  verified: Boolean!
  followerCount: Int!
  followingCount: Int!
  postCount: Int!
  isFollowing: Boolean
  isFollowedBy: Boolean
  subscription: Subscription
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

### Post
```graphql
type Post {
  id: ID!
  content: String!
  author: User!
  media: [Media!]
  replyTo: Post
  replyCount: Int!
  likeCount: Int!
  commentCount: Int!
  shareCount: Int!
  viewCount: Int!
  isLiked: Boolean!
  isBookmarked: Boolean!
  visibility: Visibility!
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

### Media
```graphql
type Media {
  id: ID!
  type: MediaType!
  url: String!
  thumbnailUrl: String
  width: Int
  height: Int
  duration: Float
  status: MediaStatus!
  variants: [MediaVariant!]
  createdAt: DateTime!
}
```

### Enums

#### MediaType
```graphql
enum MediaType {
  IMAGE
  VIDEO
  GIF
}
```

#### MediaStatus
```graphql
enum MediaStatus {
  UPLOADING
  PROCESSING
  READY
  FAILED
}
```

#### Visibility
```graphql
enum Visibility {
  PUBLIC
  FOLLOWERS
  PRIVATE
}
```

#### FeedAlgorithm
```graphql
enum FeedAlgorithm {
  CHRONOLOGICAL
  RECOMMENDED
  HYBRID
}
```

## Error Handling

GraphQL errors follow this structure:

```json
{
  "errors": [
    {
      "message": "Post not found",
      "extensions": {
        "code": "NOT_FOUND",
        "postId": "123"
      },
      "path": ["post"],
      "locations": [{"line": 2, "column": 3}]
    }
  ]
}
```

### Common Error Codes

- `UNAUTHENTICATED` - No valid authentication token
- `FORBIDDEN` - User lacks permission
- `NOT_FOUND` - Resource doesn't exist
- `VALIDATION_ERROR` - Invalid input
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `INTERNAL_SERVER_ERROR` - Server error

## Rate Limiting

Rate limits are applied per user:

- **Standard users:** 100 requests/minute
- **Premium users:** 300 requests/minute
- **Write operations:** 10/minute
- **Search queries:** 20/minute

Rate limit info is included in response headers:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640995200
```

## Pagination

Connection-based pagination follows the Relay specification:

```graphql
{
  edges {
    node {
      # Your data
    }
    cursor
  }
  pageInfo {
    hasNextPage
    hasPreviousPage
    startCursor
    endCursor
  }
}
```

**Example:**
```graphql
query {
  feed(first: 10, after: "cursor123") {
    edges {
      node { id }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

## Best Practices

1. **Request only needed fields** - GraphQL allows precise field selection
2. **Use variables** - Don't interpolate values into queries
3. **Handle errors gracefully** - Check both `data` and `errors` in response
4. **Implement retry logic** - With exponential backoff for rate limits
5. **Use subscriptions wisely** - They maintain persistent connections
6. **Cache responses** - Leverage `id` fields for normalized caching

## Examples

### Complete Post Creation Flow

```graphql
# 1. Upload media
mutation {
  # Use REST endpoint /media/upload first
}

# 2. Create post with media
mutation {
  createPost(input: {
    content: "Check out this awesome photo!"
    mediaIds: ["media-id-123"]
    visibility: PUBLIC
  }) {
    id
    content
    media {
      url
      status
    }
  }
}

# 3. Subscribe to updates
subscription {
  postUpdated(postId: "post-id-456") {
    likeCount
    commentCount
  }
}
```

### Building a Feed

```graphql
query FeedQuery($after: String) {
  feed(first: 20, after: $after, algorithm: HYBRID) {
    edges {
      node {
        id
        content
        author {
          username
          displayName
          avatarUrl
          verified
        }
        media {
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
```

### User Profile with Posts

```graphql
query UserProfile($username: String!) {
  user(username: $username) {
    id
    username
    displayName
    bio
    avatarUrl
    verified
    followerCount
    followingCount
    isFollowing
    posts(first: 10) {
      edges {
        node {
          id
          content
          media {
            url
          }
          likeCount
          createdAt
        }
      }
      pageInfo {
        hasNextPage
      }
    }
  }
}
```
