// Clean CommonJS Jest config. Keeps moduleNameMapper minimal and stable for tests.
/* eslint-disable @typescript-eslint/explicit-module-boundary-types */
const moduleNameMapper = {
  '^@/ai/services/rekognition-service$': '<rootDir>/test/mocks/rekognition-service.ts',
  '^@/ai/services/comprehend-service$': '<rootDir>/test/mocks/comprehend-service.ts',
  '^@ai/(.*)$': '<rootDir>/test/mocks/$1',
  '^@/(.*)$': '<rootDir>/src/$1',
  '^@observability/(.*)$': '<rootDir>/test/mocks/observability/$1',
  '^@observability/metrics$': '<rootDir>/test/mocks/observability/metrics.ts',
  '^@observability/logger$': '<rootDir>/test/mocks/observability/logger.ts',
  '^(?:\.\./){1,10}src/observability/logger\.js$': '<rootDir>/test/mocks/observability/logger.ts',
  '^(?:\.\./){1,10}src/observability/metrics\.js$': '<rootDir>/test/mocks/observability/metrics.ts',
  '^(\\.{1,2}/.*)\\.js$': '$1',
  '^nanoid$': '<rootDir>/test/mocks/nanoid.ts',
  '^uuid$': '<rootDir>/test/mocks/uuid.ts',
  '^ioredis$': '<rootDir>/test/mocks/ioredis.ts',
  '^redis$': '<rootDir>/test/mocks/redis.ts',
  '^@infrastructure/cache/redis-cache$': '<rootDir>/test/mocks/redis-cache.ts',
};

const config = {
  projects: [
    {
      displayName: 'unit',
      preset: 'ts-jest/presets/default-esm',
      testEnvironment: 'node',
      testMatch: ['**/test/unit/**/*.test.ts'],
      extensionsToTreatAsEsm: ['.ts'],
      moduleNameMapper,
      transform: {
        '^.+\\.[tj]sx?$': [
          'ts-jest',
          { useESM: true, tsconfig: { module: 'ES2022', moduleResolution: 'node' } },
        ],
      },
      setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
      transformIgnorePatterns: ['/node_modules/(?!(nanoid|bcrypt)/)'],
      clearMocks: true,
      resetMocks: true,
      restoreMocks: true,
    },
  ],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'node'],
  testTimeout: 30000,
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.test.ts', '!src/**/*.spec.ts', '!src/**/*.d.ts', '!src/**/index.ts'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThreshold: { global: { branches: 70, functions: 70, lines: 70, statements: 70 } },
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/cdk.out/'],
};

module.exports = config;
// Jest configuration created to stabilize test imports and mocks
/** @type {import('jest').Config} */
const moduleNameMapper = {
  '^@/ai/services/rekognition-service$': '<rootDir>/test/mocks/rekognition-service.ts',
  '^@/ai/services/comprehend-service$': '<rootDir>/test/mocks/comprehend-service.ts',
  '^@ai/(.*)$': '<rootDir>/test/mocks/$1',
  '^@/(.*)$': '<rootDir>/src/$1',
  '^@observability/(.*)$': '<rootDir>/test/mocks/observability/$1',
  '^@observability/metrics$': '<rootDir>/test/mocks/observability/metrics.ts',
  '^@observability/logger$': '<rootDir>/test/mocks/observability/logger.ts',
  // map deep relative .js built imports (many tests import '../../../../src/observability/logger.js') to mocks
  '^(?:\.\./){1,10}src/observability/logger\.js$': '<rootDir>/test/mocks/observability/logger.ts',
  '^(?:\.\./){1,10}src/observability/metrics\.js$': '<rootDir>/test/mocks/observability/metrics.ts',
  // rewrite any relative path ending with .js to extensionless path so ts-jest can resolve .ts files
  '^(\.{1,2}/.*)\.js$': '$1',
  '^nanoid$': '<rootDir>/test/mocks/nanoid.ts',
  '^uuid$': '<rootDir>/test/mocks/uuid.ts',
  '^ioredis$': '<rootDir>/test/mocks/ioredis.ts',
  '^redis$': '<rootDir>/test/mocks/redis.ts',
  '^@infrastructure/cache/redis-cache$': '<rootDir>/test/mocks/redis-cache.ts',
};

const config = {
  projects: [
    {
      displayName: 'unit',
      preset: 'ts-jest/presets/default-esm',
      testEnvironment: 'node',
      testMatch: ['**/test/unit/**/*.test.ts'],
      extensionsToTreatAsEsm: ['.ts'],
      moduleNameMapper,
      transform: {
        '^.+\\.[tj]sx?$': [
          'ts-jest',
          { useESM: true, tsconfig: { module: 'ES2022', moduleResolution: 'node' } },
        ],
      },
      setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
      transformIgnorePatterns: ['/node_modules/(?!(nanoid|bcrypt)/)'],
      clearMocks: true,
      resetMocks: true,
      restoreMocks: true,
    },
  ],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'node'],
  testTimeout: 30000,
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.test.ts', '!src/**/*.spec.ts', '!src/**/*.d.ts', '!src/**/index.ts'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThreshold: { global: { branches: 70, functions: 70, lines: 70, statements: 70 } },
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/cdk.out/'],
};

module.exports = config;
import type { Config } from 'jest';

const commonModuleNameMapper = {
  '^@/ai/services/rekognition-service$': '<rootDir>/test/mocks/rekognition-service.ts',
  '^@/ai/services/comprehend-service$': '<rootDir>/test/mocks/comprehend-service.ts',
  '^@ai/(.*)$': '<rootDir>/test/mocks/$1',
  '^@ai$': '<rootDir>/test/mocks',
  '^@/(.*)$': '<rootDir>/src/$1',
  '^@domain/(.*)$': '<rootDir>/src/domain/$1',
  '^@application/(.*)$': '<rootDir>/src/application/$1',
  '^@infrastructure/(.*)$': '<rootDir>/src/infrastructure/$1',
  '^@interfaces/(.*)$': '<rootDir>/src/interfaces/$1',
  '^@config/(.*)$': '<rootDir>/src/config/$1',
  '^@config$': '<rootDir>/src/config/index.ts',
  '^@utils/(.*)$': '<rootDir>/src/utils/$1',
  '^@security/(.*)$': '<rootDir>/src/security/$1',
  '^@observability/(.*)$': '<rootDir>/test/mocks/observability/$1',
  '^@observability/metrics$': '<rootDir>/test/mocks/observability/metrics.ts',
  '^@observability/logger$': '<rootDir>/test/mocks/observability/logger.ts',
  '^(?:\.\./){1,10}src/observability/logger\.js$': '<rootDir>/test/mocks/observability/logger.ts',
  '^(?:\.\./){1,10}src/observability/metrics\.js$': '<rootDir>/test/mocks/observability/metrics.ts',
  '^(\\.{1,2}/.*)\\.js$': '$1',
  import type { Config } from 'jest';

  const moduleNameMapper = {
    '^@/ai/services/rekognition-service$': '<rootDir>/test/mocks/rekognition-service.ts',
    '^@/ai/services/comprehend-service$': '<rootDir>/test/mocks/comprehend-service.ts',
    '^@ai/(.*)$': '<rootDir>/test/mocks/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@observability/(.*)$': '<rootDir>/test/mocks/observability/$1',
    '^@observability/metrics$': '<rootDir>/test/mocks/observability/metrics.ts',
    '^@observability/logger$': '<rootDir>/test/mocks/observability/logger.ts',
    '^(?:\.\./){1,10}src/observability/logger\.js$': '<rootDir>/test/mocks/observability/logger.ts',
    '^(?:\.\./){1,10}src/observability/metrics\.js$': '<rootDir>/test/mocks/observability/metrics.ts',
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^nanoid$': '<rootDir>/test/mocks/nanoid.ts',
    '^uuid$': '<rootDir>/test/mocks/uuid.ts',
    '^ioredis$': '<rootDir>/test/mocks/ioredis.ts',
    '^redis$': '<rootDir>/test/mocks/redis.ts',
    '^@infrastructure/cache/redis-cache$': '<rootDir>/test/mocks/redis-cache.ts',
  };

  const config: Config = {
    projects: [
      {
        displayName: 'unit',
        preset: 'ts-jest/presets/default-esm',
        testEnvironment: 'node',
        testMatch: ['**/test/unit/**/*.test.ts'],
        extensionsToTreatAsEsm: ['.ts'],
        moduleNameMapper,
        transform: {
          '^.+\\.[tj]sx?$': [
            'ts-jest',
            { useESM: true, tsconfig: { module: 'ES2022', moduleResolution: 'node' } },
          ],
        },
        setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
        transformIgnorePatterns: ['/node_modules/(?!(nanoid|bcrypt)/)'],
        clearMocks: true,
        resetMocks: true,
        restoreMocks: true,
      },
    ],
    moduleFileExtensions: ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'node'],
    testTimeout: 30000,
    collectCoverageFrom: ['src/**/*.ts', '!src/**/*.test.ts', '!src/**/*.spec.ts', '!src/**/*.d.ts', '!src/**/index.ts'],
    coverageDirectory: 'coverage',
    coverageReporters: ['text', 'lcov', 'html'],
    coverageThreshold: { global: { branches: 70, functions: 70, lines: 70, statements: 70 } },
    testPathIgnorePatterns: ['/node_modules/', '/dist/', '/cdk.out/'],
  };

  export default config;
          '^@/ai/services/rekognition-service$': '<rootDir>/test/mocks/rekognition-service.ts',
          '^@/ai/services/comprehend-service$': '<rootDir>/test/mocks/comprehend-service.ts',
          '^@ai/(.*)$': '<rootDir>/test/mocks/$1',
          '^@ai$': '<rootDir>/test/mocks',
          '^@/(.*)$': '<rootDir>/src/$1',
          '^@domain/(.*)$': '<rootDir>/src/domain/$1',
          '^@application/(.*)$': '<rootDir>/src/application/$1',
          '^@infrastructure/(.*)$': '<rootDir>/src/infrastructure/$1',
          '^@interfaces/(.*)$': '<rootDir>/src/interfaces/$1',
          '^@config/(.*)$': '<rootDir>/src/config/$1',
          '^@config$': '<rootDir>/src/config/index.ts',
          '^@utils/(.*)$': '<rootDir>/src/utils/$1',
          '^@security/(.*)$': '<rootDir>/src/security/$1',
          '^@observability/(.*)$': '<rootDir>/test/mocks/observability/$1',
          '^@observability/metrics$': '<rootDir>/test/mocks/observability/metrics.ts',
          '^@observability/logger$': '<rootDir>/test/mocks/observability/logger.ts',
          '^(\\.{1,2}/.*)\\.js$': '$1',
          import type { Config } from 'jest';

          const commonModuleNameMapper = {
            // AI service mocks
            '^@/ai/services/rekognition-service$': '<rootDir>/test/mocks/rekognition-service.ts',
            '^@/ai/services/comprehend-service$': '<rootDir>/test/mocks/comprehend-service.ts',
            '^@ai/(.*)$': '<rootDir>/test/mocks/$1',
            '^@ai$': '<rootDir>/test/mocks',

            // project aliases
            '^@/(.*)$': '<rootDir>/src/$1',
            '^@domain/(.*)$': '<rootDir>/src/domain/$1',
            '^@application/(.*)$': '<rootDir>/src/application/$1',
            '^@infrastructure/(.*)$': '<rootDir>/src/infrastructure/$1',
            '^@interfaces/(.*)$': '<rootDir>/src/interfaces/$1',
            '^@config/(.*)$': '<rootDir>/src/config/$1',
            '^@config$': '<rootDir>/src/config/index.ts',
            '^@utils/(.*)$': '<rootDir>/src/utils/$1',
            '^@security/(.*)$': '<rootDir>/src/security/$1',

            // Observability mocks
            '^@observability/(.*)$': '<rootDir>/test/mocks/observability/$1',
            '^@observability/metrics$': '<rootDir>/test/mocks/observability/metrics.ts',
            '^@observability/logger$': '<rootDir>/test/mocks/observability/logger.ts',

            // Explicitly map relative deep imports of observability JS built paths to mocks
            '^(?:\.\./){1,10}src/observability/logger\.js$': '<rootDir>/test/mocks/observability/logger.ts',
            '^(?:\.\./){1,10}src/observability/metrics\.js$': '<rootDir>/test/mocks/observability/metrics.ts',

            // rewrite any relative path ending with .js to extensionless path so ts-jest can resolve .ts files
            '^(\\.{1,2}/.*)\\.js$': '$1',

            // common test shims
            '^nanoid$': '<rootDir>/test/mocks/nanoid.ts',
            '^uuid$': '<rootDir>/test/mocks/uuid.ts',
            '^ioredis$': '<rootDir>/test/mocks/ioredis.ts',
            '^redis$': '<rootDir>/test/mocks/redis.ts',
            '^@infrastructure/cache/redis-cache$': '<rootDir>/test/mocks/redis-cache.ts',
            '^@clickhouse/client$': '<rootDir>/test/mocks/clickhouse-client.ts',
          };

          const config: Config = {
            projects: [
              {
                displayName: 'unit',
                preset: 'ts-jest/presets/default-esm',
                testEnvironment: 'node',
                testMatch: ['**/test/unit/**/*.test.ts'],
                extensionsToTreatAsEsm: ['.ts'],
                moduleNameMapper: commonModuleNameMapper,
                transform: {
                  '^.+\\.[tj]sx?$': [
                    'ts-jest',
                    {
                      useESM: true,
                      tsconfig: {
                        module: 'ES2022',
                        moduleResolution: 'node',
                      },
                    },
                  ],
                },
                transformIgnorePatterns: ['/node_modules/(?!(nanoid|bcrypt)/)'],
                setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
                clearMocks: true,
                resetMocks: true,
                restoreMocks: true,
              },
              {
                displayName: 'integration',
                preset: 'ts-jest/presets/default-esm',
                testEnvironment: 'node',
                testMatch: ['**/test/integration/**/*.test.ts'],
                extensionsToTreatAsEsm: ['.ts'],
                moduleNameMapper: commonModuleNameMapper,
                transform: {
                  '^.+\\.[tj]sx?$': [
                    'ts-jest',
                    {
                      useESM: true,
                      tsconfig: {
                        module: 'ES2022',
                        moduleResolution: 'node',
                      },
                    },
                  ],
                },
                transformIgnorePatterns: ['/node_modules/(?!(nanoid|bcrypt)/)'],
                setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
                clearMocks: true,
                resetMocks: true,
                restoreMocks: true,
              },
            ],
            moduleFileExtensions: ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'node'],
            testTimeout: 30000,
            collectCoverageFrom: [
              'src/**/*.ts',
              '!src/**/*.test.ts',
              '!src/**/*.spec.ts',
              '!src/**/*.d.ts',
              '!src/**/index.ts',
            ],
            coverageDirectory: 'coverage',
            coverageReporters: ['text', 'lcov', 'html'],
            coverageThreshold: {
              global: {
                branches: 70,
                functions: 70,
                lines: 70,
                statements: 70,
              },
            },
            testPathIgnorePatterns: ['/node_modules/', '/dist/', '/cdk.out/'],
          };

          export default config;
