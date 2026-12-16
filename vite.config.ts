import { defineConfig } from 'vite';
import { legacyWeb, media } from './tools/build/legacy.ts';

export default defineConfig({
  base: './',
  publicDir: false,
  appType: 'mpa',
  plugins: [legacyWeb],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: ['index.html', 'reports.html'],
      output: {
        // HTML, CSS and run-time URLs must share the same files (especially the GIF).
        assetFileNames({ originalFileNames }) {
          return originalFileNames.find(name => media.has(name)) ?? 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
});
