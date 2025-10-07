# Livestreaming System

Comprehensive guide to the Social Flow livestreaming infrastructure with real-time video streaming, health monitoring, and chat functionality.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Components](#components)
3. [Video Pipeline](#video-pipeline)
4. [Chat System](#chat-system)
5. [Health Monitoring](#health-monitoring)
6. [API Reference](#api-reference)
7. [Security](#security)
8. [Performance](#performance)
9. [Monitoring](#monitoring)
10. [Best Practices](#best-practices)

---

## Architecture Overview

The livestreaming system provides professional-grade live video streaming comparable to platforms like Twitch or YouTube Live. Built on AWS MediaLive for transcoding and delivery.

```
┌─────────────────────────────────────────────────────────────────────┐
│                      LIVESTREAM ARCHITECTURE                         │
└─────────────────────────────────────────────────────────────────────┘

 Broadcaster                    AWS MediaLive              Viewers
 ┌──────────┐                  ┌──────────────┐          ┌──────────┐
 │   OBS    │──RTMP Push──────▶│   Channel    │──HLS────▶│  Player  │
 │ Studio   │                  │  (1080p)     │          │          │
 └──────────┘                  │  (720p)      │          └──────────┘
                               │  (480p)      │
                               └──────────────┘
                                      │
                                      ▼
                               ┌──────────────┐
                               │ CloudFront   │
                               │ Distribution │
                               └──────────────┘
                                      │
                                      ▼
                               ┌──────────────┐
                               │  S3 Bucket   │
                               │  (HLS Files) │
                               └──────────────┘

 Chat System                   WebSocket                Real-time
 ┌──────────┐                 ┌──────────┐            ┌──────────┐
 │  Viewer  │───WS Connect───▶│  Handler │───Redis───▶│  Viewer  │
 │          │                 │          │   Pub/Sub  │          │
 └──────────┘                 └──────────┘            └──────────┘
      │                             │
      │                             ▼
      │                      ┌──────────────┐
      └─────Chat Msg────────▶│ Rate Limiter │
                             │  + Filter    │
                             └──────────────┘

 Health Monitor              MediaLive Metrics         Auto-Recovery
 ┌──────────┐               ┌──────────────┐         ┌──────────┐
 │ 10s Poll │──Get Stats───▶│   Channel    │────X───▶│ Restart  │
 │          │               │   Metrics    │ Unhealthy│ Channel  │
 └──────────┘               └──────────────┘         └──────────┘
      │                             │
      ▼                             ▼
 ┌──────────┐               ┌──────────────┐
 │ CloudWatch│               │    Redis     │
 │  Metrics  │               │    Cache     │
 └──────────┘               └──────────────┘
```

### Key Components

1. **AWS MediaLive** - Professional video transcoding service
2. **RTMP Ingest** - Industry-standard protocol for broadcasting (OBS, Streamlabs, XSplit)
3. **HLS Output** - Adaptive bitrate streaming for viewers
4. **WebSocket Chat** - Real-time messaging with moderation
5. **Health Monitoring** - Automatic problem detection and recovery
6. **CloudFront CDN** - Global content delivery with low latency

---

## Components

### 1. Start Livestream Use Case

**File**: `src/application/use-cases/livestreams/start-livestream.ts`

Creates AWS MediaLive channel and starts streaming.

#### Features

- **RTMP Push Input**: Standard protocol supported by all broadcasting software
- **Multi-Quality Outputs**: 1080p @ 5Mbps, 720p @ 2.8Mbps, 480p @ 1.4Mbps
- **H.264 Encoding**: High/Main profiles for broad compatibility
- **AAC Audio**: 96kbps stereo audio
- **HLS Packaging**: 6-second segments for low latency
- **Concurrent Limit**: One active stream per user

#### API

```typescript
interface StartLivestreamRequest {
  userId: string;
  title: string;
  description?: string;
  category?: string;
}

interface StartLivestreamResponse {
  livestreamId: string;
  rtmpUrl: string;      // Primary RTMP endpoint
  rtmpUrl2: string;     // Backup RTMP endpoint
  streamKey: string;    // Secret key for authentication
  hlsUrl: string;       // HLS playback URL for viewers
  status: 'IDLE';       // Initial status
}
```

#### Usage Example

```typescript
const result = await startLivestreamUseCase.execute({
  userId: 'user-123',
  title: 'My First Stream!',
  description: 'Playing games and chatting',
  category: 'Gaming',
});

// Configure OBS with returned credentials:
// Server: result.rtmpUrl
// Stream Key: result.streamKey

// Share with viewers: result.hlsUrl
```

#### MediaLive Configuration

```typescript
// Video Descriptions
1080p: {
  codec: H_264_HIGH_4_1,
  width: 1920,
  height: 1080,
  bitrate: 5000000,      // 5 Mbps
  frameRate: 30,
  gopSize: 60,           // 2 seconds
  profile: HIGH,
}

720p: {
  codec: H_264_MAIN_4_0,
  width: 1280,
  height: 720,
  bitrate: 2800000,      // 2.8 Mbps
  frameRate: 30,
  gopSize: 60,
  profile: MAIN,
}

480p: {
  codec: H_264_MAIN_3_1,
  width: 854,
  height: 480,
  bitrate: 1400000,      // 1.4 Mbps
  frameRate: 30,
  gopSize: 60,
  profile: MAIN,
}

// Audio Description
AAC: {
  codec: AAC,
  bitrate: 96000,        // 96 kbps
  sampleRate: 48000,     // 48 kHz
  channels: 2,           // Stereo
}
```

---

### 2. Stop Livestream Use Case

**File**: `src/application/use-cases/livestreams/stop-livestream.ts`

Gracefully stops stream and cleans up resources.

#### Features

- **Graceful Shutdown**: Waits for channel to reach IDLE state
- **State Polling**: Checks every 2 seconds, max 30 attempts (60 seconds)
- **Duration Calculation**: Accurate stream duration from timestamps
- **VOD Conversion**: Optional replay functionality
- **Async Cleanup**: Deletes MediaLive resources without blocking
- **Event Dispatch**: Notifies other systems of stream end

#### API

```typescript
interface StopLivestreamRequest {
  userId: string;
  livestreamId: string;
  createVod?: boolean;  // Convert to video-on-demand
}

interface StopLivestreamResponse {
  livestreamId: string;
  duration: number;      // Stream duration in seconds
  peakViewers: number;
  totalViews: number;
  vodId?: string;        // If VOD created
}
```

#### Usage Example

```typescript
// Stop stream and create VOD for replay
const result = await stopLivestreamUseCase.execute({
  userId: 'user-123',
  livestreamId: 'live-456',
  createVod: true,
});

console.log(`Stream lasted ${result.duration} seconds`);
console.log(`Peak viewers: ${result.peakViewers}`);
console.log(`VOD available at: /videos/${result.vodId}`);
```

#### Cleanup Process

```typescript
// 1. Stop MediaLive Channel
await mediaLive.send(new StopChannelCommand({
  ChannelId: channelId,
}));

// 2. Wait for IDLE State (polling)
while (attempts < 30) {
  const state = await getChannelState();
  if (state === 'IDLE') break;
  await sleep(2000);
  attempts++;
}

// 3. Calculate Duration
const duration = Math.floor(
  (Date.now() - livestream.startedAt.getTime()) / 1000
);

// 4. Dispatch Event
await eventBridge.putEvents({
  Entries: [{
    Source: 'livestream.service',
    DetailType: 'livestream.ended',
    Detail: { livestreamId, duration, peakViewers, createVod },
  }],
});

// 5. Async Resource Cleanup (don't await)
cleanupMediaLiveResources(channelId, inputId)
  .catch(err => logger.error({ err }, 'Cleanup failed'));
```

---

### 3. Livestream Health Monitor

**File**: `src/application/services/livestream-health-monitor.ts`

Continuous monitoring with automatic problem detection and recovery.

#### Features

- **10-Second Polling**: Regular health checks for all active streams
- **Viewer Analytics**: Real-time viewer count tracking via Redis
- **MediaLive Metrics**: Bitrate, frame rate, dropped frames
- **Health Classification**: Healthy / Degraded / Unhealthy states
- **Auto-Recovery**: Restarts unhealthy channels after 1-minute threshold
- **CloudWatch Metrics**: Published for alerting and dashboards
- **Peak Tracking**: Updates peak viewer count

#### Health Analysis

```typescript
interface StreamHealth {
  livestreamId: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  viewerCount: number;
  bitrate: number;       // bits/second
  fps: number;           // frames/second
  droppedFrames: number; // count
  lastCheckedAt: Date;
  issues: string[];
}

// Health Criteria
healthy: {
  inputActive: true,
  bitrate: >= 1000000,     // >= 1 Mbps
  fps: >= 15,              // >= 15 FPS
  droppedFrameRate: < 10%, // < 10% dropped
}

degraded: {
  inputActive: true,
  bitrate: >= 500000,      // >= 500 Kbps
  fps: >= 10,              // >= 10 FPS
  droppedFrameRate: < 20%, // < 20% dropped
}

unhealthy: {
  // Any condition not meeting degraded criteria
  // Or input inactive for > 30 seconds
}
```

#### Monitoring Loop

```typescript
// Start monitoring
monitor.startMonitoring();

// Runs every 10 seconds
async checkAllStreams() {
  const activeStreams = await repository.findActiveStreams();
  
  for (const stream of activeStreams) {
    const health = await this.checkStreamHealth(stream);
    
    // Publish CloudWatch metrics
    await this.publishMetrics(health);
    
    // Handle unhealthy streams
    if (health.status === 'unhealthy') {
      await this.handleUnhealthyStream(health);
    }
  }
}
```

#### Auto-Recovery

```typescript
// Track unhealthy duration
const unhealthyKey = `livestream:${livestreamId}:unhealthy`;
const unhealthySince = await cache.get<number>(unhealthyKey);

if (!unhealthySince) {
  // First detection - start timer
  await cache.set(unhealthyKey, Date.now(), 300);
} else {
  // Check duration
  const duration = Date.now() - unhealthySince;
  
  if (duration >= 60000) { // 1 minute threshold
    // Attempt auto-recovery
    await this.attemptAutoRecovery(livestreamId);
    
    // Clear timer
    await cache.delete(unhealthyKey);
  }
}

async attemptAutoRecovery(livestreamId: string) {
  // Stop channel
  await mediaLive.send(new StopChannelCommand({ ChannelId }));
  
  // Wait for IDLE
  await waitForState('IDLE');
  
  // Restart channel
  await mediaLive.send(new StartChannelCommand({ ChannelId }));
  
  // Notify streamer
  await notifications.send({
    userId,
    type: 'livestream:auto_recovered',
    message: 'Your stream was automatically restarted due to issues.',
  });
}
```

#### CloudWatch Metrics

```typescript
// Published metrics (10-second intervals)
{
  Namespace: 'SocialFlow/Livestream',
  Dimensions: [{ Name: 'LivestreamId', Value: livestreamId }],
  
  Metrics: [
    {
      MetricName: 'ViewerCount',
      Value: health.viewerCount,
      Unit: 'Count',
    },
    {
      MetricName: 'Bitrate',
      Value: health.bitrate,
      Unit: 'Bits/Second',
    },
    {
      MetricName: 'FrameRate',
      Value: health.fps,
      Unit: 'Count/Second',
    },
    {
      MetricName: 'DroppedFrames',
      Value: health.droppedFrames,
      Unit: 'Count',
    },
  ],
}
```

---

### 4. Chat WebSocket Handler

**File**: `src/interfaces/websocket/chat-handler.ts`

Real-time chat for livestreams with moderation and filtering.

#### Features

- **WebSocket Server**: Real-time bidirectional communication
- **JWT Authentication**: Secure connection with token validation
- **Profanity Filter**: Automatic censoring of inappropriate content
- **Rate Limiting**: 30 messages/minute per user
- **Moderator Commands**: Ban, timeout, delete messages
- **Message History**: Last 100 messages per stream
- **Auto-Moderation**: Auto-timeout for heavily censored messages
- **Redis Pub/Sub**: Multi-server scaling support

#### Connection Flow

```typescript
// Client connects
ws://chat.socialflow.com/chat?livestreamId=live-123&userId=user-456&token=jwt-token

// Server validates
1. Verify livestreamId exists
2. Verify userId + token (JWT)
3. Check if user banned from stream
4. Create connection
5. Send welcome message
6. Broadcast user joined

// Client sends messages
{
  type: 'chat_message',
  data: { message: 'Hello everyone!' }
}

// Server processes
1. Check rate limit (30/min)
2. Validate message (length, banned, timeout)
3. Filter profanity
4. Check censorship ratio
5. Store in cache (last 100)
6. Broadcast to all viewers
```

#### Message Types

```typescript
// Chat Message
{
  type: 'chat_message',
  data: {
    id: 'msg-123',
    livestreamId: 'live-456',
    userId: 'user-789',
    username: 'nirmalmina',
    message: 'Great stream!',
    timestamp: '2024-01-15T10:30:00Z',
    isModerator: false,
    isDeleted: false,
  }
}

// User Joined
{
  type: 'user_joined',
  data: {
    userId: 'user-789',
    username: 'nirmalmina',
    timestamp: '2024-01-15T10:30:00Z',
  }
}

// User Left
{
  type: 'user_left',
  data: {
    userId: 'user-789',
    timestamp: '2024-01-15T10:35:00Z',
  }
}

// Message Deleted (Moderator)
{
  type: 'message_deleted',
  data: {
    messageId: 'msg-123',
  }
}

// User Timed Out (Moderator)
{
  type: 'user_timed_out',
  data: {
    userId: 'user-789',
    duration: 300,  // seconds
  }
}

// User Banned (Moderator)
{
  type: 'user_banned',
  data: {
    userId: 'user-789',
  }
}
```

#### Moderator Commands

```typescript
// Delete Message
{
  type: 'delete_message',
  data: {
    messageId: 'msg-123',
  }
}

// Timeout User (temporary mute)
{
  type: 'timeout_user',
  data: {
    targetUserId: 'user-789',
    duration: 300,  // seconds
  }
}

// Ban User (permanent)
{
  type: 'ban_user',
  data: {
    targetUserId: 'user-789',
  }
}
```

#### Auto-Moderation

```typescript
// Profanity filter
const filtered = filterProfanity(message);
// "This is badword1" -> "This is ********"

// Check censorship ratio
const asteriskCount = (filtered.match(/\*/g) || []).length;
const ratio = asteriskCount / message.length;

if (ratio > 0.3) {
  // More than 30% censored - likely spam/abuse
  
  // Auto-timeout for 60 seconds
  await timeoutUser(livestreamId, userId, 60);
  
  // Notify user
  sendError('Message blocked due to inappropriate content');
  
  // Log for review
  logger.warn({ userId, message }, 'Message heavily censored');
}
```

#### Rate Limiting

```typescript
// Check rate limit before processing
const result = await rateLimiter.checkLimit({
  context: 'livestream:chat',
  identifier: userId,
  userId,
});

if (!result.allowed) {
  sendError({
    message: 'Rate limit exceeded. Slow down!',
    retryAfter: result.retryAfter,  // seconds
  });
  return;
}

// Rate limit: 30 messages per minute
// Window: Sliding 60-second window
// Penalty: Blocked until window expires
```

---

## Video Pipeline

### Transcoding

MediaLive transcodes RTMP input to multiple HLS outputs in real-time.

```
Input: 1920x1080@30fps RTMP stream

↓ MediaLive Transcoding (< 10 second latency)

Output 1: 1080p H.264 High @ 5 Mbps
Output 2: 720p H.264 Main @ 2.8 Mbps
Output 3: 480p H.264 Main @ 1.4 Mbps

↓ HLS Packaging

Variant Playlist (master.m3u8):
- 1080p/playlist.m3u8
- 720p/playlist.m3u8
- 480p/playlist.m3u8

Each variant: TS segments (6 seconds each)
```

### Storage Structure

```
s3://socialflow-livestreams/
  live-{livestreamId}/
    master.m3u8              # Master playlist
    1080p/
      playlist.m3u8          # Variant playlist
      segment000000.ts       # 6-second segments
      segment000001.ts
      segment000002.ts
      ...
    720p/
      playlist.m3u8
      segment000000.ts
      ...
    480p/
      playlist.m3u8
      segment000000.ts
      ...
```

### Adaptive Bitrate Switching

```typescript
// Video player (HLS.js) automatically switches quality based on:
- Network bandwidth (measured throughput)
- Buffer health (seconds buffered)
- Device capability (screen size, GPU)

// Example switching logic:
if (bandwidth > 5 Mbps && bufferHealth > 10s) {
  // Switch to 1080p
} else if (bandwidth > 2.5 Mbps && bufferHealth > 5s) {
  // Switch to 720p
} else {
  // Switch to 480p (minimum)
}
```

---

## Chat System

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      CHAT ARCHITECTURE                       │
└─────────────────────────────────────────────────────────────┘

Multiple Viewers                 Load Balancer
┌──────────┐                    ┌──────────┐
│ Viewer 1 │───WS Connection───▶│   ALB    │
└──────────┘                    └──────────┘
                                     │
┌──────────┐                         ├─────▶ Server 1
│ Viewer 2 │─────────────────────────┤       (Port 8080)
└──────────┘                         │
                                     ├─────▶ Server 2
┌──────────┐                         │       (Port 8081)
│ Viewer 3 │─────────────────────────┘
└──────────┘                                Server 3
                                            (Port 8082)
        │                                        │
        └────────────Redis Pub/Sub──────────────┘
                           │
                    ┌─────────────┐
                    │   Channel   │
                    │ live-123    │
                    └─────────────┘
```

### Multi-Server Support

```typescript
// Server publishes message
await redis.publish(`chat:${livestreamId}`, JSON.stringify(message));

// All servers subscribe
redis.subscribe(`chat:${livestreamId}`, (message) => {
  const data = JSON.parse(message);
  
  // Broadcast to local connections
  for (const connection of localConnections) {
    if (connection.livestreamId === livestreamId) {
      connection.ws.send(JSON.stringify(data));
    }
  }
});
```

---

## Security

### Authentication

```typescript
// JWT Token Validation
const token = searchParams.get('token');
const decoded = jwt.verify(token, process.env.JWT_SECRET);

// Verify user ID matches
if (decoded.userId !== searchParams.get('userId')) {
  ws.close(4001, 'Invalid token');
  return;
}

// Check token expiration
if (decoded.exp < Date.now() / 1000) {
  ws.close(4002, 'Token expired');
  return;
}
```

### Ban System

```typescript
// Ban user (permanent)
await cache.set(`livestream:${livestreamId}:banned:${userId}`, '1', 0);

// Check ban before allowing message
const isBanned = await cache.exists(`livestream:${livestreamId}:banned:${userId}`);
if (isBanned) {
  sendError('You are banned from this chat');
  return;
}

// Disconnect banned user
connection.ws.close(4003, 'Banned from chat');
```

### Timeout System

```typescript
// Timeout user (temporary)
await cache.set(
  `livestream:${livestreamId}:timeout:${userId}`,
  '1',
  durationSeconds
);

// Check timeout before allowing message
const isTimedOut = await cache.exists(`livestream:${livestreamId}:timeout:${userId}`);
if (isTimedOut) {
  sendError('You are timed out');
  return;
}

// Timeout expires automatically (Redis TTL)
```

### Content Filtering

```typescript
// Basic profanity filter
const profanityList = ['word1', 'word2', ...];

for (const word of profanityList) {
  const regex = new RegExp(`\\b${word}\\b`, 'gi');
  message = message.replace(regex, '*'.repeat(word.length));
}

// In production, use library like 'bad-words' or 'profanity-check'
```

---

## Performance

### Latency

```
RTMP Ingest → MediaLive → HLS Output → CloudFront → Viewer

Broadcaster: 0ms
MediaLive Processing: 6-10s (1 GOP + encoding)
HLS Segment Duration: 6s
CloudFront Edge: 50-200ms
Viewer Playback: 2-3 segments (12-18s)

Total End-to-End Latency: 18-28 seconds
```

### Optimization Strategies

#### 1. Low Latency HLS (LL-HLS)

```typescript
// Reduce segment duration
hlsGroupSettings: {
  SegmentLength: 2,  // 2 seconds (reduced from 6)
  Mode: 'LIVE',
}

// Result: 6-12 second latency (vs 18-28)
// Trade-off: More segments, more requests, higher CDN costs
```

#### 2. CMAF with HTTP/2

```typescript
// Use CMAF (Common Media Application Format)
containerType: 'CMAF',

// Enable HTTP/2 Server Push
// Result: Parallel segment delivery, faster load times
```

#### 3. WebRTC (Ultra Low Latency)

```typescript
// For < 1 second latency, use WebRTC instead of HLS
// Trade-offs:
// - More complex implementation
// - Less browser compatibility
// - Higher infrastructure costs
// - Better for interactive streams (gaming, auctions)
```

### Scalability

#### Concurrent Streams

```
MediaLive Capacity: 100 concurrent channels per account (soft limit)
Request limit increase via AWS Support for more channels

Cost per channel: ~$2.40/hour (HD 1080p output)
Monthly cost (24/7): ~$1,728/channel
```

#### Viewer Scalability

```
CloudFront: Virtually unlimited viewers per stream
Auto-scaling: Handles traffic spikes automatically

Cost: $0.085/GB (first 10 TB/month)
Example: 1000 viewers @ 5 Mbps for 1 hour = ~2.25 TB = ~$191
```

#### Chat Scalability

```
WebSocket connections per server: 10,000-50,000 (depends on message rate)
Horizontal scaling: Add servers behind ALB
Redis Pub/Sub: Handles millions of messages/second

Recommendation:
- Small (< 10K viewers): Single WebSocket server
- Medium (10K-100K): 3-5 servers with Redis pub/sub
- Large (> 100K): Dedicated chat service (e.g., PubNub, Pusher)
```

---

## Monitoring

### CloudWatch Alarms

```typescript
// Low Bitrate Alarm
{
  MetricName: 'Bitrate',
  Threshold: 1000000,  // 1 Mbps
  ComparisonOperator: 'LessThanThreshold',
  EvaluationPeriods: 3,  // 3 consecutive periods (30 seconds)
  AlarmActions: [SNS_TOPIC_ARN],
  AlarmDescription: 'Stream bitrate too low',
}

// High Dropped Frame Alarm
{
  MetricName: 'DroppedFrames',
  Threshold: 100,
  ComparisonOperator: 'GreaterThanThreshold',
  EvaluationPeriods: 2,  // 2 consecutive periods (20 seconds)
  AlarmActions: [SNS_TOPIC_ARN],
  AlarmDescription: 'Too many dropped frames',
}

// Viewer Count Spike
{
  MetricName: 'ViewerCount',
  Threshold: 1000,
  ComparisonOperator: 'GreaterThanThreshold',
  EvaluationPeriods: 1,
  AlarmActions: [SNS_TOPIC_ARN],
  AlarmDescription: 'Stream going viral!',
}
```

### Dashboards

```typescript
// CloudWatch Dashboard
{
  widgets: [
    // Active Streams
    {
      type: 'metric',
      metrics: [['SocialFlow/Livestream', 'ActiveStreams']],
      period: 60,
      stat: 'Sum',
    },
    
    // Total Viewers
    {
      type: 'metric',
      metrics: [['SocialFlow/Livestream', 'ViewerCount']],
      period: 60,
      stat: 'Sum',
    },
    
    // Average Bitrate
    {
      type: 'metric',
      metrics: [['SocialFlow/Livestream', 'Bitrate']],
      period: 60,
      stat: 'Average',
    },
    
    // Health Status
    {
      type: 'pie',
      metrics: [
        ['SocialFlow/Livestream', 'Healthy'],
        ['SocialFlow/Livestream', 'Degraded'],
        ['SocialFlow/Livestream', 'Unhealthy'],
      ],
    },
  ],
}
```

### Logging

```typescript
// Structured logging with context
logger.info({
  livestreamId,
  userId,
  action: 'stream_started',
  metadata: {
    title,
    channelId,
    inputId,
    rtmpUrl,
  },
}, 'Livestream started');

logger.warn({
  livestreamId,
  health: 'degraded',
  issues: ['low_bitrate', 'dropped_frames'],
  bitrate: 800000,
  fps: 24,
  droppedFrames: 15,
}, 'Stream health degraded');

logger.error({
  livestreamId,
  error: err.message,
  stack: err.stack,
}, 'Failed to start livestream');
```

---

## Best Practices

### For Broadcasters

1. **Stable Internet**: Minimum 10 Mbps upload for 1080p streaming
2. **Wired Connection**: Avoid WiFi - use Ethernet for stability
3. **Bitrate Settings**: Set OBS bitrate 20% below upload speed
4. **Keyframe Interval**: 2 seconds (GOP size = FPS × 2)
5. **Test Stream**: Always do test stream before going live
6. **Backup Connection**: Have backup internet (mobile hotspot)

#### OBS Settings

```
Output:
- Output Mode: Advanced
- Encoder: x264 (or NVENC for GPU encoding)
- Rate Control: CBR (constant bitrate)
- Bitrate: 4500 kbps (for 5 Mbps upload)
- Keyframe Interval: 2 seconds
- CPU Preset: veryfast (or fast if powerful CPU)
- Profile: high
- Tune: zerolatency

Video:
- Base Resolution: 1920x1080
- Output Resolution: 1920x1080 (or 1280x720 if upload limited)
- FPS: 30 (or 60 for gaming)

Audio:
- Sample Rate: 48 kHz
- Bitrate: 128 kbps (AAC)
```

### For Developers

1. **Error Handling**: Graceful degradation for failed streams
2. **Auto-Recovery**: Automatic restart for unhealthy channels
3. **Rate Limiting**: Protect against spam and abuse
4. **Content Moderation**: Filter profanity and harmful content
5. **Cost Optimization**: Stop idle channels, use spot instances
6. **Monitoring**: Track metrics and set up alarms
7. **Testing**: Load test chat system before launch

#### Error Handling Example

```typescript
try {
  await startLivestreamUseCase.execute(request);
} catch (error) {
  if (error.code === 'CONCURRENT_LIMIT_EXCEEDED') {
    throw new BadRequestException(
      'You already have an active stream. Please stop it first.'
    );
  } else if (error.code === 'INSUFFICIENT_CAPACITY') {
    throw new ServiceUnavailableException(
      'Livestreaming service is at capacity. Please try again later.'
    );
  } else {
    logger.error({ error }, 'Failed to start livestream');
    throw new InternalServerException(
      'Failed to start livestream. Please contact support.'
    );
  }
}
```

### For Operations

1. **Capacity Planning**: Monitor MediaLive channel usage
2. **Cost Management**: Track per-stream costs
3. **Incident Response**: Runbook for stream failures
4. **Scaling**: Auto-scale WebSocket servers
5. **Backups**: Regular backups of configuration
6. **Disaster Recovery**: Multi-region failover plan

---

## Testing

### Unit Tests

```typescript
describe('StartLivestreamUseCase', () => {
  it('should create MediaLive channel', async () => {
    const result = await useCase.execute({
      userId: 'user-123',
      title: 'Test Stream',
    });
    
    expect(result.livestreamId).toBeDefined();
    expect(result.rtmpUrl).toContain('rtmps://');
    expect(result.streamKey).toHaveLength(32);
  });
  
  it('should prevent concurrent streams', async () => {
    await useCase.execute({ userId: 'user-123', title: 'Stream 1' });
    
    await expect(
      useCase.execute({ userId: 'user-123', title: 'Stream 2' })
    ).rejects.toThrow('User already has an active stream');
  });
});
```

### Integration Tests

```typescript
describe('Livestream Integration', () => {
  it('should handle full stream lifecycle', async () => {
    // Start stream
    const stream = await startLivestreamUseCase.execute({
      userId: 'user-123',
      title: 'Integration Test',
    });
    
    // Wait for channel to be ready
    await waitForChannelState(stream.channelId, 'RUNNING');
    
    // Simulate RTMP connection
    const rtmpClient = createRTMPClient();
    await rtmpClient.connect(stream.rtmpUrl, stream.streamKey);
    await rtmpClient.publishTestVideo();
    
    // Wait for HLS output
    await waitForHLSSegments(stream.hlsUrl);
    
    // Verify playback
    const hlsClient = createHLSClient();
    const segments = await hlsClient.fetch(stream.hlsUrl);
    expect(segments).toHaveLength(3); // 3 qualities
    
    // Stop stream
    await stopLivestreamUseCase.execute({
      userId: 'user-123',
      livestreamId: stream.livestreamId,
    });
    
    // Verify cleanup
    await waitForChannelState(stream.channelId, 'IDLE');
  }, 120000); // 2-minute timeout
});
```

### Load Tests

```typescript
// k6 load test script
import ws from 'k6/ws';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 1000 },   // Ramp to 1K viewers
    { duration: '5m', target: 1000 },   // Stay at 1K
    { duration: '1m', target: 5000 },   // Ramp to 5K
    { duration: '10m', target: 5000 },  // Stay at 5K
    { duration: '1m', target: 0 },      // Ramp down
  ],
};

export default function () {
  const url = `ws://chat.socialflow.com/chat?livestreamId=live-123&userId=${__VU}&token=test`;
  
  const res = ws.connect(url, {}, function (socket) {
    socket.on('open', () => {
      // Send message every 10 seconds
      socket.setInterval(() => {
        socket.send(JSON.stringify({
          type: 'chat_message',
          data: { message: 'Hello from k6!' },
        }));
      }, 10000);
    });
    
    socket.on('message', (data) => {
      check(data, { 'message received': (m) => m.length > 0 });
    });
    
    socket.setTimeout(() => {
      socket.close();
    }, 300000); // 5 minutes
  });
  
  check(res, { 'status is 101': (r) => r && r.status === 101 });
}
```

---

## Troubleshooting

### Common Issues

#### 1. Stream Won't Start

**Symptoms**: OBS shows "Connecting..." indefinitely

**Causes**:
- Invalid RTMP URL or stream key
- Firewall blocking port 1935 (RTMP)
- MediaLive channel not in RUNNING state
- AWS service quota exceeded

**Solutions**:
```typescript
// Verify channel state
const channel = await mediaLive.send(
  new DescribeChannelCommand({ ChannelId })
);
console.log('Channel state:', channel.State);

// Check if channel is RUNNING
if (channel.State !== 'RUNNING') {
  await mediaLive.send(new StartChannelCommand({ ChannelId }));
}

// Verify RTMP credentials
console.log('RTMP URL:', stream.rtmpUrl);
console.log('Stream Key:', stream.streamKey);

// Check firewall (OBS log)
// Look for: "Failed to connect to rtmp://..."
```

#### 2. Poor Quality / Buffering

**Symptoms**: Viewers experience buffering, pixelation

**Causes**:
- Broadcaster upload speed too low
- Network congestion
- CPU overload (software encoding)
- Dropped frames

**Solutions**:
```typescript
// Check health metrics
const health = await healthMonitor.checkStreamHealth(livestream);

if (health.bitrate < 1000000) {
  // Bitrate too low
  await notifications.send({
    userId,
    message: 'Your bitrate is low. Check your internet connection.',
  });
}

if (health.droppedFrames > 100) {
  // Too many dropped frames
  await notifications.send({
    userId,
    message: 'Reduce OBS video quality or encoder preset.',
  });
}

// Recommend settings
const uploadSpeed = await measureUploadSpeed(userId);
const recommendedBitrate = uploadSpeed * 0.8; // 80% of upload

await notifications.send({
  userId,
  message: `Set OBS bitrate to ${recommendedBitrate} kbps`,
});
```

#### 3. Chat Disconnections

**Symptoms**: Users randomly disconnected from chat

**Causes**:
- WebSocket timeout (no heartbeat)
- Load balancer timeout
- Server restart
- Network issues

**Solutions**:
```typescript
// Implement heartbeat (ping/pong)
const HEARTBEAT_INTERVAL = 30000; // 30 seconds

ws.on('pong', () => {
  connection.isAlive = true;
});

setInterval(() => {
  if (connection.isAlive === false) {
    // Connection dead - terminate
    ws.terminate();
    return;
  }
  
  connection.isAlive = false;
  ws.ping();
}, HEARTBEAT_INTERVAL);

// Configure ALB timeout
// Must be > heartbeat interval (e.g., 60 seconds)
```

#### 4. Auto-Recovery Failures

**Symptoms**: Stream stays unhealthy despite auto-recovery attempts

**Causes**:
- Broadcaster disconnected
- MediaLive channel stuck
- AWS service issues
- Invalid configuration

**Solutions**:
```typescript
// Check input connection
const input = await mediaLive.send(
  new DescribeInputCommand({ InputId })
);

if (input.State !== 'ATTACHED') {
  // Input not connected
  await notifications.send({
    userId,
    message: 'Reconnect your streaming software (OBS).',
  });
}

// Force channel recreate if stuck
if (recoveryAttempts >= 3) {
  logger.warn({ livestreamId }, 'Max recovery attempts reached, recreating channel');
  
  // Delete channel
  await mediaLive.send(new DeleteChannelCommand({ ChannelId }));
  
  // Create new channel
  const newStream = await startLivestreamUseCase.execute({
    userId,
    title: livestream.title,
  });
  
  await notifications.send({
    userId,
    message: `Stream recreated. New RTMP URL: ${newStream.rtmpUrl}`,
  });
}
```

---

## Cost Optimization

### MediaLive Costs

```
Standard Channel (HD 1080p):
- Input: $0.00 (RTMP_PUSH is free)
- Encoding: $2.40/hour
- Output: $0.00 (included in channel cost)

Total: $2.40/hour = $1,728/month (24/7)

Cost Optimization:
1. Stop channels immediately when stream ends
2. Use scheduled streams (create channel just before stream)
3. Use lower resolutions for non-premium users (720p = $1.44/hour)
4. Pool channels (reuse idle channels for new streams)
```

### S3 Costs

```
Storage:
- HLS segments: ~3 GB/hour (all qualities)
- Retention: 24 hours (auto-delete old segments)
- Cost: $0.023/GB/month = $0.07/stream

Requests:
- PUT requests: ~6000/hour (1 segment/6s × 3 qualities)
- GET requests: Variable (depends on viewers)
- Cost: Negligible (~$0.01/stream)

Total: ~$0.08/stream/month
```

### CloudFront Costs

```
Data Transfer:
- 1080p stream: ~2.25 GB/hour per viewer
- 1000 viewers × 1 hour = 2,250 GB
- Cost: $0.085/GB (first 10 TB) = $191.25

Origin Requests:
- HLS playlist/segment requests
- Cost: $0.0075/10,000 requests = Negligible

Total: ~$0.19/viewer/hour (at 1080p)

Optimization:
- Encourage viewers to use lower quality (auto-select)
- Cache playlists aggressively (60-second TTL)
- Use regional edge caches (free)
```

### Total Cost Example

```
Scenario: 10 concurrent streams, 1000 viewers each, 2 hours/day

MediaLive: 10 channels × 2 hours × $2.40 = $48/day = $1,440/month
CloudFront: 10 streams × 1000 viewers × 2 hours × $0.19 = $3,800/day = $114,000/month
S3: 10 streams × $0.08 = $0.80/month

Total: ~$115,440/month

Revenue Required: $115,440 ÷ 20,000 viewer-hours = $5.77/viewer-hour
Monetization: Ads ($2-5 CPM), subscriptions ($5-10/month), donations
```

---

## Future Enhancements

### Phase 1 (Q2 2024)

- [ ] VOD conversion with thumbnail preview
- [ ] Clip creation (30-second highlights)
- [ ] Stream analytics dashboard (viewer graph, chat rate, engagement)
- [ ] Mobile streaming (RTMP from iOS/Android)
- [ ] Stream scheduling (announce future streams)

### Phase 2 (Q3 2024)

- [ ] Multi-bitrate input (adaptive encoding)
- [ ] DVR functionality (rewind live stream)
- [ ] Picture-in-picture mode
- [ ] Co-streaming (multi-host streams)
- [ ] Stream overlays (alerts, donations, polls)

### Phase 3 (Q4 2024)

- [ ] WebRTC for ultra-low latency (< 1 second)
- [ ] Screen sharing from browser
- [ ] Live polls and Q&A
- [ ] Channel points and rewards
- [ ] Emote shop and custom emotes
- [ ] Subscriber-only chat mode
- [ ] Moderation bot (auto-timeout spam)

---

## Conclusion

The Social Flow livestreaming system provides a complete, production-ready platform for live video broadcasting with professional-grade quality and reliability. Built on AWS MediaLive and CloudFront, it supports thousands of concurrent viewers with adaptive bitrate streaming, real-time chat, health monitoring, and automatic recovery.

Key strengths:
- **Professional Quality**: 1080p H.264 encoding with multiple bitrates
- **Low Latency**: 18-28 second end-to-end latency (industry standard)
- **Reliable**: Auto-recovery from network/encoder issues
- **Scalable**: Supports millions of viewers via CloudFront CDN
- **Interactive**: Real-time chat with moderation and filtering
- **Cost-Effective**: Pay-per-use pricing, stop unused channels

Ready for production deployment with monitoring, alerting, and operational runbooks.

---

**Version**: 1.0.0  
**Last Updated**: January 2024  
**Authors**: Social Flow Engineering Team
