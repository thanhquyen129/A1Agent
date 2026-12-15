import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'web-portal',
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    passWithNoTests: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      // Gate tested pure modules; full page UI is covered by component smoke tests.
      include: [
        'src/lib/**/*.ts',
        'src/services/shipmentService.ts',
        'src/services/auditService.ts',
        'src/services/demoStore.ts',
        'src/services/firebase.ts',
        'src/services/excelDownload.ts',
        'src/components/FilterBar.tsx',
        'src/pages/LoginPage.tsx',
        'src/pages/ConfigErrorPage.tsx',
      ],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx'],
      thresholds: {
        statements: 50,
        lines: 50,
      },
    },
  },
});
