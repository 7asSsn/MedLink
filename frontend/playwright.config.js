import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 40000,
  expect: { timeout: 10000 },
  use: { baseURL: process.env.MEDLINK_BASE_URL || 'http://127.0.0.1:5188', channel: 'chrome', actionTimeout: 10000 },
});
