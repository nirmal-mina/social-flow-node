# ADR-013: Multi-Layer Caching with Redis

## Status
Accepted

## Context

Social Flow experiences:
- High read-to-write ratio (90% reads, 10% writes)
- Frequent access to same data (user profiles, popular posts)
- DynamoDB costs that scale with read/write units
- Need for sub-millisecond response times
- Global user base requiring low latency

Without caching, we would:
- Incur high DynamoDB costs
- Experience higher latency
- Risk throttling under load
- Waste compute on repeated queries

## Decision

We will implement a **multi-layer caching strategy** using **Redis** (ElastiCache) with different TTLs and strategies for different data types.

### Caching Layers

1. **Application Cache** (In-memory): Hot data, milliseconds TTL
2. **Redis Cache** (ElastiCache): Shared cache, seconds to hours TTL
3. **Database** (DynamoDB): Source of truth

## Consequences

### Positive

- **Cost reduction**: 80%+ reduction in DynamoDB reads
- **Performance**: Sub-millisecond cache hits
- **Scalability**: Handles traffic spikes without database load
- **Availability**: Cached data survives database issues
- **User experience**: Faster page loads and API responses

### Negative

- **Complexity**: Cache invalidation is hard
- **Consistency**: Eventual consistency between cache and database
- **Memory costs**: Redis cluster costs (but still cheaper than DB reads)
- **Cache misses**: First request after cache expiry is slower (cache warming)
- **Debugging**: Harder to trace issues across cache layers

### Risks

- **Stale data**: Users might see outdated information
  - *Mitigation*: Smart TTLs, proactive invalidation, real-time updates
- **Cache stampede**: Many requests hit DB when cache expires
  - *Mitigation*: Cache warming, staggered TTLs, request coalescing
- **Memory pressure**: Running out of Redis memory
  - *Mitigation*: Eviction policies, memory monitoring, alerting

## Caching Strategy by Entity

### User Profiles

```typescript
{
  key: `user:${userId}`,
  ttl: 3600, // 1 hour
  strategy: 'cache-aside',
  invalidation: [
    'on-update',
    'on-avatar-change'
  ]
}
```

**Why**: User profiles change infrequently but are accessed often.

### Posts

```typescript
{
  key: `post:${postId}`,
  ttl: 3600, // 1 hour
  strategy: 'cache-aside',
  invalidation: [
    'on-update',
    'on-delete'
  ]
}
```

**Why**: Post content doesn't change, but engagement counts do (handled separately).

### Engagement Counts

```typescript
{
  key: `post:${postId}:engagement`,
  ttl: 60, // 1 minute
  strategy: 'write-through',
  invalidation: [
    'on-like',
    'on-comment',
    'on-share'
  ]
}
```

**Why**: Counts change frequently, but eventual consistency is acceptable.

### User Feed

```typescript
{
  key: `feed:${userId}:${algorithm}`,
  ttl: 900, // 15 minutes
  strategy: 'cache-aside',
  invalidation: [
    'on-new-post-from-following',
    'on-algorithm-update'
  ]
}
```

**Why**: Feed is expensive to compute, but users tolerate slight staleness.

### Trending Content

```typescript
{
  key: `trending:${timeframe}`,
  ttl: 300, // 5 minutes
  strategy: 'cache-aside',
  invalidation: [
    'on-schedule' // Recompute every 5 minutes
  ]
}
```

**Why**: Trending is expensive to compute and doesn't need real-time accuracy.

### Authentication Tokens

```typescript
{
  key: `session:${token}`,
  ttl: 86400, // 24 hours
  strategy: 'write-through',
  invalidation: [
    'on-logout',
    'on-password-change'
  ]
}
```

**Why**: Fast auth checks, explicit invalidation on logout.

## Caching Patterns

### Cache-Aside (Lazy Loading)

```typescript
async getUser(userId: string): Promise<User> {
  // Try cache first
  const cached = await this.redis.get(`user:${userId}`);
  if (cached) {
    this.metrics.increment('cache.hit');
    return JSON.parse(cached);
  }
  
  this.metrics.increment('cache.miss');
  
  // Cache miss: fetch from database
  const user = await this.db.getUser(userId);
  
  // Store in cache
  await this.redis.setex(
    `user:${userId}`,
    3600,
    JSON.stringify(user)
  );
  
  return user;
}
```

**Use for**: Read-heavy, infrequently updated data

### Write-Through

```typescript
async likePost(userId: string, postId: string): Promise<void> {
  // Update database
  await this.db.likePost(userId, postId);
  
  // Update cache immediately
  await this.redis.hincrby(`post:${postId}:engagement`, 'likeCount', 1);
  
  // Invalidate related caches
  await this.redis.del(`post:${postId}`);
}
```

**Use for**: Write-heavy data, when cache must be consistent

### Cache Warming

```typescript
async warmCache(): Promise<void> {
  // Pre-populate cache with hot data
  const popularPosts = await this.db.getTrendingPosts();
  
  for (const post of popularPosts) {
    await this.redis.setex(
      `post:${post.id}`,
      3600,
      JSON.stringify(post)
    );
  }
}
```

**Use for**: Preventing cache stampede on known hot data

## Invalidation Strategies

### Time-Based (TTL)

```typescript
await redis.setex(key, ttl, value);
```

**Pros**: Simple, prevents stale data
**Cons**: Data might be stale before expiry

### Event-Based

```typescript
// When user updates profile
await redis.del(`user:${userId}`);
await redis.del(`feed:${userId}:*`); // Invalidate feed cache
```

**Pros**: Cache always fresh
**Cons**: Complex, easy to miss invalidation cases

### Hybrid (Our Approach)

Combine TTL (safety net) + Event-based (freshness):

```typescript
class CacheManager {
  async set(key: string, value: any, options: {
    ttl: number;
    tags?: string[];
  }) {
    await this.redis.setex(key, options.ttl, JSON.stringify(value));
    
    // Store tags for bulk invalidation
    if (options.tags) {
      for (const tag of options.tags) {
        await this.redis.sadd(`tag:${tag}`, key);
      }
    }
  }
  
  async invalidateByTag(tag: string) {
    const keys = await this.redis.smembers(`tag:${tag}`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      await this.redis.del(`tag:${tag}`);
    }
  }
}

// Usage
await cache.set(`post:${id}`, post, {
  ttl: 3600,
  tags: [`user:${post.authorId}`, 'posts']
});

// Invalidate all posts by user
await cache.invalidateByTag(`user:${userId}`);
```

## Redis Architecture

### Cluster Configuration

```typescript
{
  nodeType: 'cache.r6g.xlarge',
  numCacheNodes: 3,
  engine: 'redis',
  engineVersion: '7.0',
  automaticFailoverEnabled: true,
  multiAZEnabled: true,
  snapshotRetentionLimit: 5,
  snapshotWindow: '03:00-05:00'
}
```

### Data Structures

| Use Case | Data Structure | Example |
|----------|----------------|---------|
| Simple values | String | `user:123` → JSON |
| Counters | String (INCR) | `post:123:likes` → 42 |
| Collections | Hash | `post:123` → {likes: 42, comments: 10} |
| Lists | List | `feed:123` → [post1, post2, ...] |
| Sets | Set | `tag:trending` → {post1, post2, ...} |
| Sorted sets | ZSet | `trending` → [(post1, score1), ...] |

## Monitoring

### Key Metrics

```typescript
{
  'cache.hit.rate': 'Percentage of cache hits',
  'cache.miss.rate': 'Percentage of cache misses',
  'cache.memory.used': 'Memory usage',
  'cache.evictions': 'Number of evicted keys',
  'cache.latency.p99': '99th percentile latency'
}
```

### Alerts

- Cache hit rate < 80%
- Memory usage > 80%
- Evictions > 1000/minute
- P99 latency > 10ms

## Alternatives Considered

### Memcached

**Pros:**
- Simple, fast
- Multi-threaded
- Slightly less memory overhead

**Cons:**
- No persistence
- Limited data structures
- No clustering

**Why not chosen:** Redis provides richer features (persistence, data structures, clustering) needed for our use cases.

### DynamoDB DAX

**Pros:**
- Native DynamoDB cache
- Transparent caching
- Simple setup

**Cons:**
- Expensive
- Only caches DynamoDB
- Less flexible
- Can't cache computed values

**Why not chosen:** More expensive and less flexible than Redis.

### Application-Level Caching Only

**Pros:**
- No external dependency
- Lowest latency
- No network calls

**Cons:**
- Not shared across instances
- Memory limited by instance size
- Cache invalidation impossible

**Why not chosen:** Need shared cache across Lambda functions and API instances.

## References

- [Redis Best Practices](https://redis.io/docs/manual/patterns/)
- [Cache-Aside Pattern](https://docs.microsoft.com/en-us/azure/architecture/patterns/cache-aside)
- [ElastiCache Best Practices](https://docs.aws.amazon.com/AmazonElastiCache/latest/red-ug/BestPractices.html)
- Related: [ADR-001: DynamoDB Selection](./001-database-selection.md)
