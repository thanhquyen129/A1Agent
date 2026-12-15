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
        'src/db/**/*.ts',
        'src/security/**/*.ts',
        'src/storage/**/*.ts',
        'src/zalo/**/*.ts',
      ],
      exclude: [
        'src/**/*.test.ts',
        'src/index.ts',
        'src/parsers/index.ts',
        'src/test-utils/**',
        // Thin live SDK / OAuth adapters only (Sprint 2 P1.1 carve-out).
        'src/zalo/zca-sdk-adapter.ts',
        'src/storage/drive-apis.ts',
        'src/db/firebase-admin.ts',
        'src/ai/genai-sdk-adapter.ts',
        // Test doubles / type-only modules (no production logic).
        'src/zalo/mock-gateway.ts',
        'src/zalo/types.ts',
        'src/db/types.ts',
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
