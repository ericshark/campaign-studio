import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4181';
export default defineConfig({
  testDir: './tests',
  testMatch: 'studio.spec.js',
  workers: 1,
  use: { baseURL, headless: true },
  webServer: {
    command: 'node tests/browser-server.js',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
});
