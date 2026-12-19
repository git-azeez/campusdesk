import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

/**
 * Core-owned vitest config. Both the marketing and portal workstreams add
 * specs under src/**; keep them there rather than inventing a second runner.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', '.next', 'playwright', 'e2e'],
    css: false,
    restoreMocks: true,
    clearMocks: true,
  },
});
