// Jest setup file
import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Set test environment
process.env['NODE_ENV'] = 'test';
process.env['AWS_REGION'] = 'us-east-1';

// Mock AWS SDK clients for unit tests
jest.mock('@aws-sdk/client-dynamodb');
jest.mock('@aws-sdk/client-s3');
jest.mock('@aws-sdk/client-sqs');
jest.mock('@aws-sdk/client-sns');
jest.mock('@aws-sdk/client-cognito-identity-provider');
jest.mock('@aws-sdk/client-mediaconvert');
jest.mock('@opensearch-project/opensearch');
jest.mock('ioredis');

// Global test timeout
jest.setTimeout(30000);

// Suppress console logs during tests (optional)
if (process.env['SUPPRESS_LOGS'] === 'true') {
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
}
