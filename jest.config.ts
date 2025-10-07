import type { Config } from 'jest';

const config: Config = {
  projects: [
    {
      displayName: 'unit',
      preset: 'ts-jest/presets/default-esm',
      testEnvironment: 'node',
      testMatch: ['**/test/unit/**/*.test.ts'],
      extensionsToTreatAsEsm: ['.ts'],
      moduleNameMapper: {
        '^@domain/(.*)\\.js$': '<rootDir>/src/domain/$1',
        '^@domain/(.*)$': '<rootDir>/src/domain/$1',
        '^@application/(.*)\\.js$': '<rootDir>/src/application/$1',
        '^@application/(.*)$': '<rootDir>/src/application/$1',
        '^@infrastructure/(.*)\\.js$': '<rootDir>/src/infrastructure/$1',
        '^@infrastructure/(.*)$': '<rootDir>/src/infrastructure/$1',
        '^@interfaces/(.*)\\.js$': '<rootDir>/src/interfaces/$1',
        '^@interfaces/(.*)$': '<rootDir>/src/interfaces/$1',
        '^@config/(.*)\\.js$': '<rootDir>/src/config/$1',
        '^@config/(.*)$': '<rootDir>/src/config/$1',
        '^@utils/(.*)\\.js$': '<rootDir>/src/utils/$1',
        '^@utils/(.*)$': '<rootDir>/src/utils/$1',
        '^@observability/(.*)\\.js$': '<rootDir>/src/observability/$1',
        '^@observability/(.*)$': '<rootDir>/src/observability/$1',
        '^@security/(.*)\\.js$': '<rootDir>/src/security/$1',
        '^@security/(.*)$': '<rootDir>/src/security/$1',
        '^(\\.{1,2}/.*)\\.js$': '$1',
      },
      transform: {
        '^.+\\.tsx?$': [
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
      moduleNameMapper: {
        '^@domain/(.*)\\.js$': '<rootDir>/src/domain/$1',
        '^@domain/(.*)$': '<rootDir>/src/domain/$1',
        '^@application/(.*)\\.js$': '<rootDir>/src/application/$1',
        '^@application/(.*)$': '<rootDir>/src/application/$1',
        '^@infrastructure/(.*)\\.js$': '<rootDir>/src/infrastructure/$1',
        '^@infrastructure/(.*)$': '<rootDir>/src/infrastructure/$1',
        '^@interfaces/(.*)\\.js$': '<rootDir>/src/interfaces/$1',
        '^@interfaces/(.*)$': '<rootDir>/src/interfaces/$1',
        '^@config/(.*)\\.js$': '<rootDir>/src/config/$1',
        '^@config/(.*)$': '<rootDir>/src/config/$1',
        '^@utils/(.*)\\.js$': '<rootDir>/src/utils/$1',
        '^@utils/(.*)$': '<rootDir>/src/utils/$1',
        '^@observability/(.*)\\.js$': '<rootDir>/src/observability/$1',
        '^@observability/(.*)$': '<rootDir>/src/observability/$1',
        '^@security/(.*)\\.js$': '<rootDir>/src/security/$1',
        '^@security/(.*)$': '<rootDir>/src/security/$1',
        '^(\\.{1,2}/.*)\\.js$': '$1',
      },
      transform: {
        '^.+\\.tsx?$': [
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
      setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
      clearMocks: true,
      resetMocks: true,
      restoreMocks: true,
    },
  ],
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
