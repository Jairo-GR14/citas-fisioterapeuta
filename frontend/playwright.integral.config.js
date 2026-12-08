import { defineConfig } from '@playwright/test';
const port = process.env.QA_INT_FRONTEND_PORT || '5189';
export default defineConfig({
  testDir: './e2e/integral', testMatch: '**/*.spec.js',
  timeout: 180000, expect: { timeout: 7000 }, retries: 0, workers: 1,
  outputDir: `${process.env.QA_INT_RUN_DIR}/test-results`,
  reporter: [['list'], ['html', { outputFolder: `${process.env.QA_INT_RUN_DIR}/html`, open: 'never' }],
    ['json', { outputFile: `${process.env.QA_INT_RUN_DIR}/results.json` }],
    ['./e2e/integral/registry-reporter.mjs']],
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: 'chromium', channel: 'msedge',
    viewport: { width: 1440, height: 900 }, actionTimeout: 15000, navigationTimeout: 15000, screenshot: 'off', trace: 'off' },
});
