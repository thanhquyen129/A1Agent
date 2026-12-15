import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'bot-worker',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: [
        'src/parsers/**/*.ts',
        'src/pipeline/**/*.ts',
        'src/ai/**/*.ts',
        'src/config/**/*.ts',
        'src/domain/**/*.ts',
        'src/ops/**/*.ts',
      ],
      exclude: ['src/**/*.test.ts', 'src/index.ts', 'src/parsers/index.ts', 'src/test-utils/**'],
      thresholds: {
        statements: 85,
        branches: 85,
        functions: 85,
        lines: 85,
      },
    },
  },
});
