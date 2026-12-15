import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'web-portal',
    environment: 'node',
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      include: [],
      thresholds: undefined,
    },
  },
});
