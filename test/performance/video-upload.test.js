// k6 Performance Test for Video Upload & Publishing
// Run with: k6 run test/performance/video-upload.test.js

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { SharedArray } from 'k6/data';

// Custom metrics
const uploadErrors = new Rate('upload_errors');
const uploadLatency = new Trend('upload_latency');
const transcodingLatency = new Trend('transcoding_latency');
const totalVideosUploaded = new Counter('total_videos_uploaded');

// Test configuration
export const options = {
  scenarios: {
    // Scenario 1: Constant upload rate
    constant_upload: {
      executor: 'constant-arrival-rate',
      duration: '10m',
      rate: 5, // 5 uploads per second
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 100,
      exec: 'uploadVideo',
    },
    // Scenario 2: Spike test
    spike_test: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 20,
      maxVUs: 200,
      stages: [
        { duration: '2m', target: 5 }, // Normal load
        { duration: '1m', target: 50 }, // Spike!
        { duration: '2m', target: 5 }, // Back to normal
      ],
      exec: 'uploadVideo',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<5000', 'p(99)<10000'], // Upload < 5s (95%), < 10s (99%)
    upload_errors: ['rate<0.05'], // Error rate < 5%
    upload_latency: ['p(95)<5000'],
    transcoding_latency: ['p(95)<30000'], // Transcoding < 30s
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';

// Simulated video data (small files for testing)
const testVideoData = new SharedArray('videos', function () {
  return [
    {
      filename: 'test_video_1.mp4',
      size: 1024 * 1024 * 5, // 5MB
      duration: 30,
    },
    {
      filename: 'test_video_2.mp4',
      size: 1024 * 1024 * 10, // 10MB
      duration: 60,
    },
    {
      filename: 'test_video_3.mp4',
      size: 1024 * 1024 * 20, // 20MB
      duration: 120,
    },
  ];
});

export function setup() {
  // Create test user and authenticate
  const registerRes = http.post(
    `${BASE_URL}/graphql`,
    JSON.stringify({
      query: `
        mutation {
          register(input: {
            username: "perftest_${Date.now()}"
            email: "perftest_${Date.now()}@example.com"
            password: "PerfTest123!"
            displayName: "Performance Test User"
          }) {
            token
            user {
              id
            }
          }
        }
      `,
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );

  const data = JSON.parse(registerRes.body);
  return {
    authToken: data.data.register.token,
    userId: data.data.register.user.id,
  };
}

export function uploadVideo(data) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.authToken}`,
  };

  // Step 1: Request upload URL
  const uploadStart = Date.now();

  const video = testVideoData[Math.floor(Math.random() * testVideoData.length)];

  const initiateRes = http.post(
    `${BASE_URL}/graphql`,
    JSON.stringify({
      query: `
        mutation {
          initiateVideoUpload(input: {
            filename: "${video.filename}"
            fileSize: ${video.size}
            duration: ${video.duration}
            mimeType: "video/mp4"
          }) {
            uploadId
            uploadUrl
            videoId
          }
        }
      `,
    }),
    { headers }
  );

  check(initiateRes, {
    'initiate upload successful': (r) => r.status === 200,
    'upload URL received': (r) => {
      const body = JSON.parse(r.body);
      return body.data && body.data.initiateVideoUpload.uploadUrl;
    },
  });

  if (initiateRes.status !== 200) {
    uploadErrors.add(1);
    return;
  }

  const initiateData = JSON.parse(initiateRes.body).data.initiateVideoUpload;

  // Step 2: Upload video chunks (simulated)
  // In real test, you'd upload actual file chunks
  const uploadRes = http.put(
    initiateData.uploadUrl,
    '0'.repeat(video.size), // Simulated video data
    {
      headers: {
        'Content-Type': 'video/mp4',
      },
    }
  );

  check(uploadRes, {
    'video upload successful': (r) => r.status === 200 || r.status === 201,
  });

  if (uploadRes.status !== 200 && uploadRes.status !== 201) {
    uploadErrors.add(1);
    return;
  }

  // Step 3: Complete upload and trigger transcoding
  const completeRes = http.post(
    `${BASE_URL}/graphql`,
    JSON.stringify({
      query: `
        mutation {
          completeVideoUpload(input: {
            videoId: "${initiateData.videoId}"
            uploadId: "${initiateData.uploadId}"
          }) {
            video {
              id
              status
              processingProgress
            }
          }
        }
      `,
    }),
    { headers }
  );

  const uploadDuration = Date.now() - uploadStart;
  uploadLatency.add(uploadDuration);

  check(completeRes, {
    'complete upload successful': (r) => r.status === 200,
    'video is processing': (r) => {
      const body = JSON.parse(r.body);
      return (
        body.data &&
        body.data.completeVideoUpload.video.status === 'PROCESSING'
      );
    },
  });

  if (completeRes.status === 200) {
    totalVideosUploaded.add(1);

    // Step 4: Poll for transcoding completion (optional)
    const videoId = initiateData.videoId;
    pollTranscodingStatus(videoId, headers);
  } else {
    uploadErrors.add(1);
  }

  sleep(1);
}

function pollTranscodingStatus(videoId, headers) {
  const maxPolls = 10;
  const pollInterval = 3; // seconds

  for (let i = 0; i < maxPolls; i++) {
    const statusRes = http.post(
      `${BASE_URL}/graphql`,
      JSON.stringify({
        query: `
          query {
            video(id: "${videoId}") {
              id
              status
              processingProgress
              transcodedVariants {
                resolution
                url
              }
            }
          }
        `,
      }),
      { headers }
    );

    if (statusRes.status === 200) {
      const body = JSON.parse(statusRes.body);
      const video = body.data.video;

      if (video.status === 'READY') {
        transcodingLatency.add(i * pollInterval * 1000);
        break;
      }
    }

    if (i < maxPolls - 1) {
      sleep(pollInterval);
    }
  }
}

export function teardown(data) {
  console.log('Video upload performance test completed');
  console.log(`Total videos uploaded: ${totalVideosUploaded}`);
}
