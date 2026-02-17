import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'elevator-simulator-game',
    globals: true,
    environment: 'node',
    include: [
      'packages/**/*.test.ts',
      'apps/**/*.test.ts',
      'services/**/*.test.ts',
      'tests/integration/**/*.test.ts',
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
      include: [
        'packages/*/src/**/*.ts',
        'apps/*/src/**/*.ts',
        'services/*/src/**/*.ts',
      ],
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/build/**',
        '**/*.d.ts',
        '**/*.config.ts',
        '**/tests/**',
        '**/*.test.ts',
      ],
    },
    testTimeout: 30000,
    hookTimeout: 10000,
    teardownTimeout: 10000,
    maxConcurrency: 10,
    retry: 0,
    reporters: ['verbose'],
    outputFile: {
      junit: './test-results/junit.xml',
    },
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: false,
      },
    },
  },
  resolve: {
    alias: {
      '@elevator-simulator/shared-types': '/packages/shared-types/src',
      '@elevator-simulator/simulation-engine': '/packages/simulation-engine/src',
      '@elevator-simulator/scoring-engine': '/packages/scoring-engine/src',
      '@elevator-simulator/strategy-sdk': '/packages/strategy-sdk/src',
      '@elevator-simulator/testing-utils': '/packages/testing-utils/src',
    },
  },
});
