# Video Upload & Transcoding Pipeline

## Overview

The Social Flow video pipeline provides production-grade video processing with adaptive bitrate streaming, automatic captioning, content moderation, and thumbnail generation. Built on AWS MediaConvert, Transcribe, and Rekognition.

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌──────────────────┐
│   Client    │─────▶│ InitiateUpload│─────▶│ Presigned S3 URL │
│             │      │   UseCase     │      │  (Direct Upload) │
└─────────────┘      └──────────────┘      └──────────┬───────┘
                                                       │
                                                       ▼
                                            ┌──────────────────┐
                     ┌─────────────────────│  S3 ObjectCreated │
                     │                     │      Event        │
                     ▼                     └──────────────────┘
              ┌──────────────┐                      │
              │ FinalizeUpload│◀─────────────────────┘
              │   UseCase     │
              └───────┬──────┘
                      │
                      ▼
          ┌──────────────────────┐
          │ video.uploaded Event │
          │   (EventBridge)      │
          └──────────┬───────────┘
                     │
        ┌────────────┼────────────┬──────────────┐
        ▼            ▼            ▼              ▼
┌──────────────┐ ┌────────┐ ┌──────────┐ ┌──────────────┐
│ MediaConvert │ │Transcribe│ │Rekognition│ │  Thumbnail   │
│  (Transcode) │ │(Captions)│ │(Moderation)│ │  Generation  │
└──────┬───────┘ └────┬───┘ └─────┬────┘ └──────┬───────┘
       │              │           │              │
       └──────────────┴───────────┴──────────────┘
                      │
                      ▼
          ┌─────────────────────┐
          │ MediaConvert Complete│
          │       Event          │
          └──────────┬──────────┘
                     │
                     ▼
           ┌──────────────────┐
           │TranscodeComplete  │
           │     Handler       │
           └────────┬─────────┘
                    │
         ┌──────────┴──────────┬────────────────┐
         ▼                     ▼                ▼
  ┌────────────┐     ┌─────────────────┐  ┌──────────────┐
  │Update Video│     │CloudFront       │  │video.published│
  │  Status    │     │Invalidation     │  │    Event      │
  └────────────┘     └─────────────────┘  └──────────────┘
```

## Components

### 1. InitiateUploadUseCase

**Purpose:** Generate presigned S3 URL for direct upload

**Features:**
- File validation (size, MIME type, extension)
- Duration validation for videos
- Multipart upload support for files > 100 MB
- Premium user benefits (higher limits)
- Creates video entity in PENDING status

**Request Flow:**
```typescript
POST /api/videos/upload/initiate
{
  "filename": "my-video.mp4",
  "fileSize": 52428800,  // 50 MB
  "mimeType": "video/mp4",
  "duration": 300,        // 5 minutes
  "title": "My Cool Video",
  "description": "Video description"
}
```

**Response:**
```typescript
{
  "uploadId": "abc-123",
  "videoId": "vid-456",
  "presignedUrl": "https://s3.amazonaws.com/...",
  "expiresAt": "2025-10-07T15:30:00Z",
  "multipartUpload": {  // For large files
    "uploadId": "xyz-789",
    "key": "videos/user123/vid-456/original.mp4"
  }
}
```

**File Size Limits:**
- Standard users: 500 MB
- Premium users: 2 GB

**Duration Limits:**
- Standard users: 15 minutes
- Premium users: 2 hours

### 2. FinalizeUploadUseCase

**Purpose:** Handle S3 ObjectCreated events and trigger processing

**Triggered by:** S3 bucket event notification

**Actions:**
1. Retrieve video entity from database
2. Validate video is in PENDING status
3. Update status to PROCESSING
4. Dispatch `video.uploaded` event to EventBridge

**Event Schema:**
```json
{
  "source": "social-flow.videos",
  "detail-type": "video.uploaded",
  "detail": {
    "videoId": "vid-456",
    "userId": "user-123",
    "s3Bucket": "social-flow-uploads",
    "s3Key": "videos/user123/vid-456/original.mp4",
    "fileSize": 52428800,
    "etag": "abc123...",
    "mimeType": "video/mp4",
    "duration": 300
  }
}
```

### 3. VideoIngestHandler

**Purpose:** Process uploaded video with MediaConvert, Transcribe, and Rekognition

**Triggered by:** `video.uploaded` EventBridge event

**Processing Pipeline:**

#### a) MediaConvert Transcoding

**Quality Presets:**
- 240p @ 400 Kbps (426×240)
- 360p @ 800 Kbps (640×360)
- 480p @ 1.4 Mbps (854×480)
- 720p @ 2.8 Mbps (1280×720)
- 1080p @ 5 Mbps (1920×1080)
- 1440p @ 10 Mbps (2560×1440)
- 2160p @ 20 Mbps (3840×2160)

**Output Format:** HLS (HTTP Live Streaming)
- Segmented for adaptive bitrate
- 6-second segments
- Master playlist with all qualities
- Individual quality playlists

**Codec Settings:**
- Video: H.264 (Main Profile)
- Audio: AAC (96 Kbps, 48 kHz, Stereo)
- Container: MPEG-TS

#### b) Thumbnail Generation

**Keyframe Extraction:**
- 10% mark (early preview)
- 50% mark (middle frame - default thumbnail)
- 90% mark (near end)

**Thumbnail Specs:**
- Resolution: 1280×720 (16:9)
- Format: JPEG
- Quality: 80%

#### c) Auto-Captioning (AWS Transcribe)

**Features:**
- Automatic speech recognition
- English language (configurable)
- Multiple output formats:
  - WebVTT (.vtt) for web players
  - SRT (.srt) for compatibility

**Accessibility:**
- WCAG 2.1 compliant
- Improves SEO
- Better user experience

#### d) Content Moderation (AWS Rekognition)

**Detection Categories:**
- Explicit Nudity
- Suggestive Content
- Violence
- Graphic Content
- Drugs/Smoking
- Hate Symbols

**Confidence Threshold:** 50%

**Actions:**
- Flag for manual review if detected
- Store moderation metadata
- Trigger notification to moderation team

### 4. TranscodeCompleteHandler

**Purpose:** Handle MediaConvert job completion and update video status

**Triggered by:** MediaConvert CloudWatch Events

**Success Flow:**
1. Parse output files (all quality variants)
2. Extract thumbnail URLs
3. Build HLS manifest URL
4. Update video entity to READY status
5. Invalidate CloudFront cache
6. Dispatch `video.published` event
7. Notify video author

**Failure Flow:**
1. Check retry count (max 3 retries)
2. If retries remaining:
   - Update status to RETRYING
   - Queue new transcoding job
3. If max retries reached:
   - Update status to FAILED
   - Store error message
   - Dispatch `video.failed` event
   - Notify video author

**Video Entity Updates:**
```typescript
{
  status: 'ready',
  processingStatus: 'completed',
  outputVariants: [
    {
      quality: '1080p',
      width: 1920,
      height: 1080,
      url: 'https://cdn.socialflow.com/videos/user123/vid-456/hls/1080p.m3u8',
      bitrate: 5000000
    },
    // ... other qualities
  ],
  thumbnailUrl: 'https://cdn.socialflow.com/videos/user123/vid-456/thumbnails/thumb_50pct.jpg',
  thumbnails: [
    'https://cdn.socialflow.com/.../thumb_10pct.jpg',
    'https://cdn.socialflow.com/.../thumb_50pct.jpg',
    'https://cdn.socialflow.com/.../thumb_90pct.jpg'
  ],
  hlsManifestUrl: 'https://cdn.socialflow.com/videos/user123/vid-456/hls/master.m3u8',
  updatedAt: '2025-10-07T15:45:00Z'
}
```

## Storage Structure

### S3 Bucket Layout

```
social-flow-videos/
├── videos/
│   └── {userId}/
│       └── {videoId}/
│           ├── original.mp4          # Source file
│           ├── hls/
│           │   ├── master.m3u8       # Master playlist
│           │   ├── 240p.m3u8
│           │   ├── 240p_00001.ts
│           │   ├── 240p_00002.ts
│           │   ├── 360p.m3u8
│           │   ├── ... (all qualities)
│           │   └── 2160p_XXXXX.ts
│           ├── thumbnails/
│           │   ├── thumb_10pct.jpg
│           │   ├── thumb_50pct.jpg
│           │   └── thumb_90pct.jpg
│           └── metadata.json
└── transcriptions/
    └── {videoId}/
        ├── transcript.vtt
        └── transcript.srt
```

### CloudFront Distribution

**Origin:** S3 bucket with OAI (Origin Access Identity)

**Cache Behavior:**
- HLS segments: Cache for 1 year
- Master playlist: Cache for 5 minutes
- Thumbnails: Cache for 1 month

**Custom Domain:** `cdn.socialflow.com`

## Video Status State Machine

```
┌─────────┐
│ PENDING │  Initial state after upload initiation
└────┬────┘
     │ S3 upload completes
     ▼
┌────────────┐
│ PROCESSING │  MediaConvert job running
└─────┬──────┘
      │
      ├──── Success ────▶ ┌───────┐
      │                   │ READY │  Video published
      │                   └───────┘
      │
      ├──── Failure ────▶ ┌──────────┐
      │                   │ RETRYING │  Retry attempt
      │                   └────┬─────┘
      │                        │
      │                        ├─── Success ───▶ READY
      │                        └─── Max Retries ─▶ ┌────────┐
      │                                            │ FAILED │
      │                                            └────────┘
      │
      └──── Canceled ───▶ ┌──────────┐
                          │ CANCELED │
                          └──────────┘
```

## Performance Characteristics

### Transcoding Times

Approximate times based on source video duration:

| Duration | 1080p Source | 4K Source |
|----------|--------------|-----------|
| 1 min    | ~2-3 min     | ~4-6 min  |
| 5 min    | ~10-15 min   | ~20-30 min|
| 15 min   | ~30-45 min   | ~60-90 min|
| 1 hour   | ~2-3 hours   | ~4-6 hours|

**Factors:**
- Source quality/codec
- Number of output qualities
- MediaConvert queue capacity
- Audio complexity

### Cost Optimization

**Strategies:**
1. **Adaptive Quality Selection**
   - Don't generate 4K output for 720p source
   - Skip 240p for short videos (< 30s)

2. **On-Demand Transcoding**
   - Generate only popular qualities initially
   - Transcode additional qualities on demand

3. **Smart Caching**
   - CloudFront reduces origin requests
   - Long cache times for immutable content

4. **S3 Lifecycle Policies**
   - Move original files to Glacier after 30 days
   - Delete processing artifacts after 7 days

## Error Handling

### Common Errors

#### 1. Invalid File Format
**Error:** MediaConvert fails with codec error
**Solution:** Validate file format in InitiateUpload
**Prevention:** Client-side validation before upload

#### 2. Corrupted Upload
**Error:** MediaConvert fails to read file
**Solution:** Retry upload with different network
**Prevention:** Client-side integrity check (checksum)

#### 3. Insufficient Permissions
**Error:** MediaConvert can't read S3 object
**Solution:** Verify IAM role permissions
**Prevention:** Infrastructure-as-Code validation

#### 4. Quota Exceeded
**Error:** MediaConvert queue at capacity
**Solution:** Implement queue with retries
**Prevention:** Monitor queue depth

### Retry Strategy

**Exponential Backoff:**
```
Attempt 1: Immediate
Attempt 2: Wait 1 minute
Attempt 3: Wait 5 minutes
Max Attempts: 3
```

**Idempotency:**
- Use `videoId` as MediaConvert job tag
- Check for existing jobs before creating new

## Security

### Upload Security

**Validation:**
- File size limits enforced
- MIME type whitelist
- File extension validation
- Magic byte verification

**Access Control:**
- Presigned URLs expire after 15 minutes
- Signed with temporary credentials
- Limited to specific S3 path

**Content Security:**
- Automatic moderation scanning
- Manual review queue for flagged content
- DMCA takedown support

### Storage Security

**S3 Bucket:**
- Block public access
- Encryption at rest (AES-256)
- Versioning enabled
- Access logging

**CloudFront:**
- HTTPS only
- Signed URLs for premium content
- Geographic restrictions (if needed)

## Monitoring

### CloudWatch Metrics

**Custom Metrics:**
```typescript
- video.upload.initiated (Count)
- video.transcode.started (Count)
- video.transcode.completed (Count)
- video.transcode.failed (Count)
- video.processing.duration (Milliseconds)
- video.transcription.completed (Count)
- video.moderation.flagged (Count)
```

### CloudWatch Alarms

**Critical:**
- Transcode failure rate > 5%
- Average processing time > 2x expected
- Queue depth > 1000

**Warning:**
- Retry rate > 10%
- S3 upload errors > 1%
- Moderation flag rate > 20%

### Logs

**Structured Logging:**
```json
{
  "level": "info",
  "timestamp": "2025-10-07T15:30:00Z",
  "videoId": "vid-456",
  "userId": "user-123",
  "action": "transcode.completed",
  "duration": 180000,
  "outputQualities": ["240p", "360p", "480p", "720p", "1080p"],
  "fileSize": 52428800,
  "transcodeTime": 600000
}
```

## Testing

### Unit Tests

```typescript
describe('InitiateUploadUseCase', () => {
  it('should generate presigned URL for valid video', async () => {
    const result = await initiateUpload.execute({
      userId: 'user-123',
      filename: 'video.mp4',
      fileSize: 10485760, // 10 MB
      mimeType: 'video/mp4',
    });

    expect(result.presignedUrl).toBeDefined();
    expect(result.videoId).toBeDefined();
  });

  it('should reject oversized video for standard user', async () => {
    await expect(
      initiateUpload.execute({
        userId: 'user-123',
        filename: 'huge.mp4',
        fileSize: 600 * 1024 * 1024, // 600 MB
        mimeType: 'video/mp4',
        isPremiumUser: false,
      })
    ).rejects.toThrow('File too large');
  });
});
```

### Integration Tests

```typescript
describe('Video Upload Flow', () => {
  it('should complete full upload and transcode cycle', async () => {
    // 1. Initiate upload
    const initResult = await initiateUpload.execute(params);

    // 2. Simulate S3 upload
    await s3Client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: initResult.s3Key,
      Body: videoBuffer,
    }));

    // 3. Wait for processing
    await waitForVideoStatus(initResult.videoId, 'ready', 5 * 60 * 1000);

    // 4. Verify outputs
    const video = await videoRepo.findById(initResult.videoId);
    expect(video.status).toBe('ready');
    expect(video.outputVariants).toHaveLength(7);
    expect(video.thumbnails).toHaveLength(3);
  });
});
```

## Best Practices

### 1. Progressive Upload

```typescript
// Client-side: Upload in chunks for large files
const chunkSize = 5 * 1024 * 1024; // 5 MB
for (let i = 0; i < file.size; i += chunkSize) {
  const chunk = file.slice(i, i + chunkSize);
  await uploadChunk(chunk, i / chunkSize + 1);
  updateProgress((i + chunkSize) / file.size);
}
```

### 2. Client-Side Validation

```typescript
// Validate before upload
const validMimeTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
if (!validMimeTypes.includes(file.type)) {
  throw new Error('Invalid file type');
}

if (file.size > maxSize) {
  throw new Error('File too large');
}
```

### 3. Graceful Degradation

```typescript
// If HLS fails, fall back to progressive download
const videoElement = document.querySelector('video');
if (Hls.isSupported()) {
  const hls = new Hls();
  hls.loadSource(video.hlsManifestUrl);
  hls.attachMedia(videoElement);
} else if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
  videoElement.src = video.hlsManifestUrl;
} else {
  // Fallback to highest quality MP4
  videoElement.src = video.outputVariants[0].url;
}
```

### 4. Optimize for Mobile

```typescript
// Auto-select quality based on network
const connection = navigator.connection;
let targetQuality = '720p';

if (connection) {
  if (connection.effectiveType === '4g') {
    targetQuality = '1080p';
  } else if (connection.effectiveType === '3g') {
    targetQuality = '480p';
  } else {
    targetQuality = '360p';
  }
}
```

## Future Enhancements

1. **Live Transcoding**
   - Real-time transcoding for livestreams
   - Lower latency with CMAF

2. **AI Features**
   - Automated chapter detection
   - Smart thumbnail selection
   - Scene detection
   - Object/face recognition for searchability

3. **Advanced Analytics**
   - Heatmaps (most watched parts)
   - Engagement metrics
   - Drop-off analysis

4. **Interactive Features**
   - Polls/quizzes in videos
   - Branching narratives
   - 360° video support
