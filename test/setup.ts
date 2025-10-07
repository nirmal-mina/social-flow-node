// Jest setup file
import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Set test environment
process.env['NODE_ENV'] = 'test';
process.env['AWS_REGION'] = 'us-east-1';

// Note: jest.setTimeout and mocks in ESM mode should be configured in jest.config.ts
// or done in individual test files using jest.unstable_mockModule()
