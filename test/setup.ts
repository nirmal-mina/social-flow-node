// Jest setup file
import { config } from 'dotenv';
import { jest } from '@jest/globals';
import { createRequire } from 'module';

// Load test environment variables
config({ path: '.env.test' });

// Set test environment
process.env['NODE_ENV'] = 'test';
process.env['AWS_REGION'] = 'us-east-1';

// Make jest globally available for ESM compatibility
(global as any).jest = jest;

// Provide a global require shim so tests that call require(...) in ESM context still work.
// Provide a global require shim so tests that call require(...) in ESM context still work.
(global as any).require = (moduleName: string) => {
	// Try direct jest mock first
	try {
		return (global as any).jest.requireMock(moduleName);
	} catch (e) {
		// Try a normalized form where '@/x' -> '@x' since some tests use '@/...'
		try {
			if (moduleName.startsWith('@/')) {
				return (global as any).jest.requireMock(moduleName.replace('@/', '@'));
			}
		} catch (e2) {
			// fallthrough
		}
		// As a last resort handle a few common CJS mock wrappers by using Node's require from ESM
		try {
			const nodeRequire = createRequire(import.meta.url);
			// Special-case 'redis' to return our CJS wrapper when tests call require('redis')
			if (moduleName === 'redis') {
				return nodeRequire(`${process.cwd()}/test/mocks/redis.cjs`);
			}
			// If nothing matched, rethrow original error
			throw e;
		} catch (e3) {
			throw e;
		}
	}
};

// Expose a helper to extend timeout if needed
jest.setTimeout(30000);

// Note: Additional ESM-specific mocks can use jest.unstable_mockModule in individual tests.
