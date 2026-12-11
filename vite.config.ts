/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The site is served from https://<user>.github.io/daily-todo/ on GitHub Pages.
export default defineConfig({
  base: '/daily-todo/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // A zone with daylight saving time, so date tests cover DST transitions.
    env: { TZ: 'America/New_York' },
    setupFiles: ['./src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
