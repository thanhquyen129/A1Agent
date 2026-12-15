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
        'src/commands/**/*.ts',
        'src/scheduler/**/*.ts',
      ],
      exclude: [
        'src/**/*.test.ts',
        'src/index.ts',
        'src/parsers/index.ts',
        'src/test-utils/**',
        // Thin live SDK / OAuth adapters only (Sprint 2 P1.1 carve-out).
        // genai-sdk-adapter.ts is INCLUDED in coverage (Sprint 3 Audit Gate).
        'src/zalo/zca-sdk-adapter.ts',
        'src/storage/drive-apis.ts',
        'src/db/firebase-admin.ts',
        // Live cron CLI (needs Firebase/Drive credentials).
        'src/ops/backup-firestore-cli.ts',
        // Chaos suite is behavioral evidence; keep out of line % gates.
        'src/chaos/**',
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
