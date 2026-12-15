import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Never preload heavy download-only chunks on Login/Dashboard.
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter(
          (d) => !d.includes('exceljs') && !d.includes('jszip') && !/\/excel-[^/]+\.js$/.test(d),
        );
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('/node_modules/exceljs/')) return 'exceljs';
          if (norm.includes('/node_modules/jszip/')) return 'jszip';
          return undefined;
        },
      },
    },
  },
});
