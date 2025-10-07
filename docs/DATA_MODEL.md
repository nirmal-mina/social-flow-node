# DynamoDB Single-Table Design

## Overview

Social Flow uses a **single-table design** with DynamoDB to optimize for access patterns and minimize costs. This design enables efficient queries across multiple entity types while maintaining ACID guarantees through conditional writes and optimistic concurrency control.

## Table Schema

### Primary Table: `social-flow-main`

| Attribute | Type | Description |
|-----------|------|-------------|
| `PK` | String | Partition Key - Entity identifier |
| `SK` | String | Sort Key - Relationship or timestamp |
| `EntityType` | String | Entity discriminator (USER, POST, COMMENT, etc.) |
| `GSI1PK` | String | GSI1 Partition Key - Secondary access pattern |
| `GSI1SK` | String | GSI1 Sort Key - Usually timestamp for chronological sorting |
| `GSI2PK` | String | GSI2 Partition Key - Trending/scoring access pattern |
| `GSI2SK` | Number | GSI2 Sort Key - Numeric score for ranking |
| `GSI3PK` | String | GSI3 Partition Key - User content index |
| `GSI3SK` | String | GSI3 Sort Key - Timestamp for user content |
| `version` | Number | Optimistic concurrency control version |
| `ttl` | Number | Unix timestamp for automatic item expiration |
| ...data attributes | Various | Entity-specific data |

### Global Secondary Indexes (GSIs)

#### GSI1: Time-Based Index
- **PK**: `GSI1PK`
- **SK**: `GSI1SK`
- **Purpose**: Chronological queries (posts, comments, hashtags)
- **Projection**: ALL

#### GSI2: Trending/Score Index
- **PK**: `GSI2PK`
- **SK**: `GSI2SK`
- **Purpose**: Ranked/trending content queries
- **Projection**: ALL

#### GSI3: User Content Index
- **PK**: `GSI3PK`
- **SK**: `GSI3SK`
- **Purpose**: User-specific content queries
- **Projection**: ALL

## Access Patterns

### User Entity

#### Pattern: Get user profile
```
PK = USER#<userId>
SK = PROFILE
```

#### Pattern: Get user settings
```
PK = USER#<userId>
SK = SETTINGS
```

#### Pattern: Get user subscription
```
PK = USER#<userId>
SK = SUBSCRIPTION
```

### Post Entity

#### Pattern: Get post by ID
```
PK = POST#<postId>
SK = METADATA
```

#### Pattern: Get posts by author (chronological)
```
GSI3PK = USER#<authorId>
GSI3SK begins_with POST#
```

#### Pattern: Get posts by hashtag (chronological)
```
PK = HASHTAG#<tag>
SK begins_with POSTREF#
GSI1PK = HASHTAG#<tag>
GSI1SK = <timestamp>
```

#### Pattern: Get trending posts
```
GSI2PK = TRENDING#POST
GSI2SK = <score> (descending)
```

### Comment Entity

#### Pattern: Get comments for a post
```
PK = POST#<postId>
SK begins_with COMMENT#
```

#### Pattern: Get replies to a comment
```
PK = COMMENT#<commentId>
SK begins_with REPLY#
```

### Follow Relationship

#### Pattern: Get followers of a user
```
PK = USER#<userId>
SK begins_with FOLLOWER#
```

#### Pattern: Get users followed by a user
```
PK = USER#<userId>
SK begins_with FOLLOWING#
```

#### Pattern: Check if user A follows user B
```
PK = USER#<userA>
SK = FOLLOWING#<userB>
```

### FollowRequest Entity

#### Pattern: Get pending follow requests for a user
```
PK = USER#<userId>
SK begins_with FOLLOWREQ#PENDING#
```

#### Pattern: Get follow request by ID
```
PK = FOLLOWREQ#<requestId>
SK = METADATA
```

### Reaction Entity

#### Pattern: Get user's reaction to a post
```
PK = POST#<postId>
SK = REACTION#<userId>
```

#### Pattern: Get all reactions for a post
```
PK = POST#<postId>
SK begins_with REACTION#
```

### Timeline/Feed Entity

#### Pattern: Get user's home timeline
```
PK = TIMELINE#<userId>
SK begins_with POSTREF#
```
Sort by SK descending for reverse chronological order.

### Notification Entity

#### Pattern: Get notifications for a user (chronological)
```
PK = USER#<userId>
SK begins_with NOTIFICATION#
```

#### Pattern: Get unread notifications
```
PK = USER#<userId>
SK begins_with NOTIFICATION#UNREAD#
```

### Video Entity

#### Pattern: Get video metadata
```
PK = VIDEO#<videoId>
SK = METADATA
```

#### Pattern: Get video renditions
```
PK = VIDEO#<videoId>
SK begins_with RENDITION#
```

#### Pattern: Get video job status
```
PK = VIDEOJOB#<jobId>
SK = STATUS
```

### Live Stream Entity

#### Pattern: Get live stream details
```
PK = LIVESTREAM#<streamId>
SK = METADATA
```

#### Pattern: Get active live streams
```
GSI1PK = LIVESTREAM#ACTIVE
GSI1SK = <startedAt>
```

#### Pattern: Get user's live streams
```
GSI3PK = USER#<userId>
GSI3SK begins_with LIVESTREAM#
```

### Playlist Entity

#### Pattern: Get playlist
```
PK = PLAYLIST#<playlistId>
SK = METADATA
```

#### Pattern: Get playlist items
```
PK = PLAYLIST#<playlistId>
SK begins_with ITEM#<position>
```

#### Pattern: Get user's playlists
```
GSI3PK = USER#<userId>
GSI3SK begins_with PLAYLIST#
```

### Watch History Entity

#### Pattern: Get user's watch history (chronological)
```
PK = USER#<userId>
SK begins_with WATCHHISTORY#
```

#### Pattern: Get watch history for a video
```
PK = VIDEO#<videoId>
SK begins_with WATCHHISTORY#
```

### Recommendation Snapshot

#### Pattern: Get user's recommendations
```
PK = USER#<userId>
SK = RECOMMENDATIONS#<algorithm>
TTL = <expirationTimestamp>
```

### Session Entity

#### Pattern: Get user sessions
```
PK = USER#<userId>
SK begins_with SESSION#
```

#### Pattern: Get session by ID
```
PK = SESSION#<sessionId>
SK = METADATA
```

### Abuse Report Entity

#### Pattern: Get reports for content
```
PK = CONTENT#<contentId>
SK begins_with ABUSEREPORT#
```

#### Pattern: Get pending reports (moderation queue)
```
GSI2PK = ABUSEREPORT#PENDING
GSI2SK = <priority_score>
```

#### Pattern: Get reports by reporter
```
GSI3PK = USER#<reporterId>
GSI3SK begins_with ABUSEREPORT#
```

### Moderation Flag Entity

#### Pattern: Get moderation flags for content
```
PK = CONTENT#<contentId>
SK begins_with MODFLAG#
```

#### Pattern: Get moderation queue by severity
```
GSI2PK = MODFLAG#<severity>
GSI2SK = <createdAt>
```

### Content Tombstone

#### Pattern: Check if content is deleted
```
PK = TOMBSTONE#<contentType>#<contentId>
SK = METADATA
TTL = <expirationTimestamp>
```

### Billing Event Entity

#### Pattern: Get user's billing history
```
PK = USER#<userId>
SK begins_with BILLING#
```

#### Pattern: Get billing events by type (chronological)
```
GSI1PK = BILLING#<eventType>
GSI1SK = <timestamp>
```

### API Key Entity

#### Pattern: Get user's API keys
```
PK = USER#<userId>
SK begins_with APIKEY#
```

#### Pattern: Validate API key
```
PK = APIKEY#<keyHash>
SK = METADATA
```

### Device Entity (Push Notifications)

#### Pattern: Get user's devices
```
PK = USER#<userId>
SK begins_with DEVICE#
```

## Conditional Write Patterns

### Optimistic Concurrency Control

All mutable entities include a `version` attribute. Updates use a condition expression:

```javascript
{
  ConditionExpression: 'attribute_exists(PK) AND version = :expectedVersion',
  ExpressionAttributeValues: {
    ':expectedVersion': currentVersion
  },
  UpdateExpression: 'SET version = version + 1, #data = :newData, updatedAt = :now'
}
```

### Idempotency

For idempotent operations, use idempotency key:

```javascript
{
  ConditionExpression: 'attribute_not_exists(PK) OR idempotencyKey = :key',
  ExpressionAttributeValues: {
    ':key': idempotencyKey
  }
}
```

### Prevent Duplicate Follows

```javascript
{
  ConditionExpression: 'attribute_not_exists(PK)',
  // Will fail if follow relationship already exists
}
```

### Atomic Counters

Increment counts without reading first:

```javascript
{
  UpdateExpression: 'ADD likeCount :inc',
  ExpressionAttributeValues: {
    ':inc': 1
  }
}
```

## TTL Configuration

Entities with automatic expiration:

| Entity | TTL Field | Use Case |
|--------|-----------|----------|
| Session | `ttl` | Expired sessions cleanup |
| Recommendation Snapshot | `ttl` | Stale recommendations |
| Content Tombstone | `ttl` | Purge old tombstones |
| Idempotency Record | `ttl` | Cleanup old idempotency keys |
| Rate Limit Bucket | `ttl` | Expired rate limit windows |

## Capacity Planning

### Read Patterns
- **Get user profile**: 1 RCU (≤4KB)
- **Get timeline (50 items)**: 5-10 RCUs
- **Get post with comments (50)**: 5-10 RCUs
- **Check follow relationship**: 1 RCU

### Write Patterns
- **Create post**: 1 WCU + 1 WCU (GSI projection)
- **Like post**: 1 WCU (atomic counter)
- **Create comment**: 1 WCU
- **Follow user**: 2 WCUs (bidirectional)

### Provisioning Recommendations

**Development**:
- Base table: 5 RCU / 5 WCU
- Each GSI: 5 RCU / 5 WCU

**Production**:
- Base table: 100 RCU / 50 WCU (on-demand recommended)
- Each GSI: 100 RCU / 50 WCU
- Auto-scaling targets: 70% utilization

## Data Migration Strategy

### Adding New Attributes
- Use sparse indexes (only items with the attribute)
- Backfill asynchronously via scan

### Changing Access Patterns
1. Create new GSI with desired structure
2. Backfill data to new GSI
3. Update application to use new GSI
4. Verify and delete old GSI

### Schema Evolution
- All entities include `EntityType` and `version`
- Use application-level schema validation (Zod)
- Maintain backward compatibility for reads

## Best Practices

1. **Avoid Hot Partitions**: Distribute writes across partition keys using user IDs or timestamp prefixes
2. **Batch Operations**: Use `BatchGetItem` and `BatchWriteItem` for multiple operations
3. **Consistent Reads**: Only use when necessary (costs 2x RCUs)
4. **Query vs Scan**: Always prefer Query over Scan
5. **Projection Expressions**: Retrieve only needed attributes to reduce costs
6. **GSI Overloading**: Reuse GSIs for multiple access patterns where possible

## Example Item Structures

### User Profile Item
```json
{
  "PK": "USER#user_abc123",
  "SK": "PROFILE",
  "EntityType": "USER",
  "GSI3PK": "USER#user_abc123",
  "GSI3SK": "USER#2024-01-15T10:30:00Z",
  "handle": "@john_doe",
  "email": "john@example.com",
  "displayName": "Nirmal Mina",
  "bio": "Software Engineer",
  "avatarUrl": "https://cdn.../avatar.jpg",
  "followersCount": 1234,
  "followingCount": 567,
  "isVerified": true,
  "isPrivate": false,
  "version": 5,
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-03-20T14:22:00Z"
}
```

### Post Item
```json
{
  "PK": "POST#post_xyz789",
  "SK": "METADATA",
  "EntityType": "POST",
  "GSI1PK": "POST",
  "GSI1SK": "2024-03-20T14:22:00Z",
  "GSI3PK": "USER#user_abc123",
  "GSI3SK": "POST#2024-03-20T14:22:00Z",
  "authorId": "user_abc123",
  "text": "Hello world! #typescript #nodejs",
  "media": [],
  "hashtags": ["typescript", "nodejs"],
  "mentions": [],
  "likeCount": 42,
  "commentCount": 7,
  "viewCount": 523,
  "shareCount": 3,
  "visibility": "PUBLIC",
  "moderationStatus": "APPROVED",
  "version": 2,
  "createdAt": "2024-03-20T14:22:00Z",
  "updatedAt": "2024-03-20T15:00:00Z"
}
```

### Hashtag Reference Item
```json
{
  "PK": "HASHTAG#typescript",
  "SK": "POSTREF#1710945720#post_xyz789",
  "EntityType": "HASHTAG",
  "GSI1PK": "HASHTAG#typescript",
  "GSI1SK": "2024-03-20T14:22:00Z",
  "postId": "post_xyz789",
  "authorId": "user_abc123",
  "score": 42,
  "createdAt": "2024-03-20T14:22:00Z"
}
```

### Timeline Entry Item
```json
{
  "PK": "TIMELINE#user_def456",
  "SK": "POSTREF#1710945720#post_xyz789",
  "EntityType": "TIMELINE",
  "postId": "post_xyz789",
  "authorId": "user_abc123",
  "score": 85,
  "insertedAt": "2024-03-20T14:22:00Z"
}
```

### Trending Post (GSI2 Projection)
```json
{
  "PK": "POST#post_xyz789",
  "SK": "METADATA",
  "GSI2PK": "TRENDING#POST",
  "GSI2SK": 9542,  // Engagement score (descending)
  "...": "..."
}
```

## Monitoring & Alarms

### Key Metrics
- `ConsumedReadCapacityUnits` / `ConsumedWriteCapacityUnits`
- `UserErrors` (throttling, conditional check failures)
- `SystemErrors`
- GSI projection lag

### Alarm Thresholds
- Read/Write throttles > 10 per minute
- User errors > 1% of requests
- Conditional check failures > 5% (indicates high contention)
