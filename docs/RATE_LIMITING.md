# Rate Limiting System

## Overview

The Social Flow rate limiting system provides production-grade request throttling with adaptive penalties, anomaly detection, and shadow-ban capabilities. It uses Redis with Lua scripts for atomic operations and combines token bucket and sliding window algorithms for accurate rate limiting.

## Architecture

### Components

1. **RedisRateLimiter** (`infrastructure/cache/redis-rate-limiter.ts`)
   - Low-level Redis operations with Lua scripts
   - Atomic rate limit checks and updates
   - Violation tracking and shadow-ban management

2. **RateLimitService** (`application/services/rate-limit-service.ts`)
   - Business logic and context-specific rules
   - Dynamic adjustments based on account age and premium status
   - Adaptive penalties for repeated violations

## Algorithms

### Hybrid Token Bucket + Sliding Window

The system combines two algorithms for better accuracy:

**Token Bucket:**
- Allows burst traffic up to bucket capacity
- Refills at constant rate (tokens per second)
- Smooth rate limiting over time

**Sliding Window:**
- Hard limit on requests per time window
- Prevents gaming the system at window boundaries
- More accurate than fixed window

**Why Hybrid?**
- Token bucket handles bursts gracefully
- Sliding window prevents abuse
- Combined approach provides both flexibility and protection

## Rate Limit Contexts

### Authentication
- `auth:login`: 5 requests/minute (prevents brute force)
- `auth:register`: 3 requests/hour (prevents spam accounts)
- `auth:password-reset`: 3 requests/hour (prevents enumeration)

### Content Creation
- `post:create`: 10 posts/hour (standard), 20/hour (premium)
- `comment:create`: 30 comments/hour
- `reaction:add`: 100 reactions/hour

### Social Actions
- `follow:request`: 50 requests/hour (prevents mass following)
- `message:send`: 30 messages/minute

### Search & Discovery
- `search:query`: 30 queries/minute
- `search:users`: 20 queries/minute

### Media Upload
- `upload:init`: 10 uploads/hour (standard), 20/hour (premium)
- `livestream:start`: 3 streams/day

## Dynamic Adjustments

### Account Age Factor

New accounts get stricter limits to prevent abuse:

```typescript
Age < 1 day:  50% of base limit
Age < 7 days: 30% → 100% (scales linearly)
Age ≥ 7 days: 100% of base limit
```

**Example:**
- Post creation for new account (< 1 day): 5 posts/hour
- Post creation for 3-day account: ~6 posts/hour
- Post creation for 7+ day account: 10 posts/hour

### Premium Tier Benefits

Premium users get 2x rate limits:

```typescript
Standard: 10 posts/hour
Premium:  20 posts/hour
```

## Adaptive Penalties

The system applies progressive penalties for repeated violations:

| Violations | Penalty Multiplier | Effective Limit |
|------------|-------------------|-----------------|
| 0          | 1x                | 100%            |
| 1          | 2x                | 50%             |
| 2          | 4x                | 25%             |
| 3+         | 10x               | 10%             |

**Example:**
- Base limit: 30 comments/hour
- After 1 violation: 15 comments/hour
- After 2 violations: 7.5 comments/hour
- After 3 violations: 3 comments/hour

Violations reset after 1 hour of good behavior.

## Shadow Ban

### What is Shadow Ban?

Silent rate limiting that appears to succeed but actually blocks requests. The user doesn't receive error messages, making it harder for abusers to detect and adapt.

### When Applied

- **5 violations within 1 hour**: Automatic 24-hour shadow ban
- **Manual application**: Moderators can apply shadow bans

### Effect

- All requests return `allowed: false` with `remaining: 0`
- No error messages sent to client
- Rate limit appears normal from user perspective

## Anomaly Detection

### Velocity Detection

Compares current activity rate to 7-day average:

```typescript
if (currentRate > averageRate * 10) {
  // Flag for review (don't block automatically)
  logger.warn('Anomalous velocity detected');
}
```

**Example:**
- User averages 5 posts/hour over past week
- Suddenly posts 50 times in one hour
- System flags as anomalous (10x increase)

### Mention Storm Detection

Tracks mentions within 5-minute sliding window:

```typescript
if (mentionsInLast5Min > 20) {
  logger.warn('Mention storm detected');
  // Trigger review queue
}
```

**Purpose:** Prevent mention spam and harassment campaigns.

## Usage Examples

### Basic Usage

```typescript
import { RateLimitService } from '@application/services/rate-limit-service';

const rateLimiter = new RateLimitService(redisUrl);
await rateLimiter.connect();

// Check and enforce limit
await rateLimiter.enforceLimit({
  context: 'post:create',
  identifier: `user:${userId}`,
  userId,
  accountAge: 30, // days
  isPremiumUser: false,
});

// Create post...
```

### Check Without Enforcing

```typescript
const result = await rateLimiter.checkLimit({
  context: 'comment:create',
  identifier: `user:${userId}`,
  userId,
});

if (!result.allowed) {
  return {
    message: `Rate limit exceeded. Try again in ${result.retryAfter} seconds`,
    resetAt: result.resetAt,
    remaining: result.remaining,
  };
}
```

### Track Mentions

```typescript
await rateLimiter.trackMention(userId, mentionedUserId);

// System automatically detects mention storms
```

### Manual Shadow Ban

```typescript
// Ban user for 24 hours
await rateLimiter.shadowBanUser(userId, 24 * 60 * 60);

// Check ban status
const isBanned = await rateLimiter.isUserShadowBanned(userId);
```

## Redis Key Patterns

### Rate Limit Data
```
ratelimit:{identifier}:window     - Sorted set for sliding window
ratelimit:{identifier}:bucket     - Hash for token bucket state
```

### Violations & Bans
```
ratelimit:violations:{userId}     - Violation counter (1 hour TTL)
ratelimit:shadowban:{userId}      - Shadow ban flag
```

### Activity Tracking
```
ratelimit:activity:{userId}:{context}  - 7-day activity history
ratelimit:mentions:{userId}            - 5-minute mention window
```

## Lua Scripts

### Why Lua Scripts?

- **Atomicity**: Multiple operations execute as single transaction
- **Performance**: Reduces network round-trips
- **Correctness**: No race conditions

### Hybrid Algorithm Script

```lua
-- Check sliding window
redis.call('ZREMRANGEBYSCORE', key .. ':window', 0, now - window)
local current = redis.call('ZCARD', key .. ':window')

-- Apply penalty multiplier
local effective_limit = math.floor(limit / penalty)

-- Check token bucket
local tokens = get_current_tokens()
tokens = refill_tokens(tokens, elapsed, refill_rate)

-- Allow if both pass
if current < effective_limit and tokens >= 1 then
  -- Consume resources
  tokens = tokens - 1
  redis.call('ZADD', key .. ':window', now, now .. ':' .. random())
  allowed = 1
end

return {allowed, remaining, reset_at, penalty}
```

## Monitoring & Metrics

### Key Metrics to Track

1. **Rate limit hit rate**: % of requests blocked
2. **Violation rate**: Users hitting limits repeatedly
3. **Shadow ban count**: Active shadow bans
4. **Anomaly detection rate**: Flagged anomalous behavior
5. **Mention storm count**: Detected mention spam

### CloudWatch Alarms

```typescript
// High rate limit hit rate (> 10%)
if (blockedRequests / totalRequests > 0.1) {
  alert('Possible DDoS or legitimate traffic spike');
}

// High violation rate (> 5%)
if (usersWithViolations / totalUsers > 0.05) {
  alert('Check if limits are too strict');
}
```

## Performance Considerations

### Redis Operations

- All operations use O(log N) sorted sets or O(1) hashes
- Lua scripts reduce network latency
- Automatic cleanup prevents memory bloat

### Caching Strategy

```typescript
// Rate limit status cached in application memory (100ms)
const cachedStatus = await cache.get(`rl:status:${userId}`);
if (cachedStatus && Date.now() - cachedStatus.timestamp < 100) {
  return cachedStatus.result;
}
```

### Cleanup Job

Run periodic cleanup to remove expired data:

```typescript
// Every 1 hour
cron.schedule('0 * * * *', async () => {
  await rateLimiter.cleanup();
});
```

## Best Practices

### 1. Use Specific Contexts

```typescript
// ✅ Good: Specific context
await rateLimiter.enforceLimit({
  context: 'post:create',
  identifier: `user:${userId}`,
});

// ❌ Bad: Generic context
await rateLimiter.enforceLimit({
  context: 'api:general',
  identifier: userId,
});
```

### 2. Combine User and IP Identifiers

```typescript
// Prevent both account abuse and IP-based attacks
const identifier = `${userId}:${ipAddress}`;
await rateLimiter.enforceLimit({
  context: 'auth:login',
  identifier,
});
```

### 3. Graceful Degradation

```typescript
try {
  await rateLimiter.enforceLimit(params);
} catch (error) {
  if (error instanceof RateLimitExceededError) {
    // Return friendly message
    return res.status(429).json({
      error: 'Too many requests',
      retryAfter: error.context?.retryAfter,
      resetAt: error.context?.resetAt,
    });
  }
  // Log and fail open if Redis is down
  logger.error({ error }, 'Rate limiter error - failing open');
}
```

### 4. Monitor and Adjust

- Review rate limit hit rates weekly
- Adjust limits based on legitimate user behavior
- Consider premium tier benefits

## Testing

### Unit Tests

```typescript
describe('RateLimitService', () => {
  it('should allow requests within limit', async () => {
    const result = await rateLimiter.checkLimit({
      context: 'post:create',
      identifier: 'user:123',
    });
    
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBeGreaterThan(0);
  });

  it('should block requests exceeding limit', async () => {
    // Exhaust limit
    for (let i = 0; i < 10; i++) {
      await rateLimiter.checkLimit({
        context: 'post:create',
        identifier: 'user:123',
      });
    }

    // Should be blocked now
    const result = await rateLimiter.checkLimit({
      context: 'post:create',
      identifier: 'user:123',
    });
    
    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBeGreaterThan(0);
  });

  it('should apply penalties after violations', async () => {
    // Record violations
    await rateLimiter.recordViolation('user:123');
    await rateLimiter.recordViolation('user:123');

    // Check penalty applied (4x slower)
    const violations = await rateLimiter.getViolationCount('user:123');
    expect(violations).toBe(2);
  });
});
```

### Load Testing

```typescript
// k6 load test script
export default function() {
  const response = http.post('https://api.socialflow.com/posts', {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  
  check(response, {
    'status is 200 or 429': (r) => [200, 429].includes(r.status),
  });
}
```

## Troubleshooting

### High Rate Limit Hit Rate

**Symptoms:** Many legitimate users getting blocked

**Solutions:**
1. Increase base limits for specific contexts
2. Check if legitimate traffic pattern changed
3. Review account age adjustments

### Low Hit Rate But High Abuse

**Symptoms:** Abuse still occurring despite rate limits

**Solutions:**
1. Lower limits for new accounts
2. Implement more aggressive penalties
3. Enable shadow-ban mode for repeat offenders

### Redis Memory Growth

**Symptoms:** Redis memory usage increasing over time

**Solutions:**
1. Ensure cleanup job is running
2. Verify TTLs are set on all keys
3. Review key expiration patterns

## Future Enhancements

1. **Machine Learning Integration**
   - Predictive rate limiting based on user behavior patterns
   - Automated limit adjustments

2. **Distributed Rate Limiting**
   - Multi-region support with eventual consistency
   - Redis Cluster for horizontal scaling

3. **Custom Policies**
   - User-defined rate limit rules
   - Time-of-day based adjustments

4. **Advanced Analytics**
   - Real-time dashboards
   - Abuse pattern detection
   - Automated report generation
