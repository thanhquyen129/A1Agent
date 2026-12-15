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
        'src/ops/logger.ts',
        'src/ops/telegram-alert.ts',
        'src/ops/healthServer.ts',
        'src/ops/graceful-shutdown.ts',
        'src/db/doc-id.ts',
        'src/db/types.ts',
        'src/db/memory-shipment-repository.ts',
        'src/db/system-status-writer.ts',
        'src/security/sessionCrypto.ts',
      ],
      exclude: [
        'src/**/*.test.ts',
        'src/index.ts',
        'src/parsers/index.ts',
        'src/test-utils/**',
        'src/pipeline/messageProcessor.ts',
      ],
      thresholds: {
        statements: 85,
        branches: 85,
        functions: 85,
        lines: 85,
      },
    },
  },
});
