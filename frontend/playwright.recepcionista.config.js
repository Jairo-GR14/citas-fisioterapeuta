import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/recepcionista',
  testMatch: '**/*.spec.js',
  timeout: 30000,
  expect: { timeout: 8000 },
  retries: 0,
  workers: 1,
  outputDir: `${process.env.QA_REC_RUN_DIR}/test-results`,
  reporter: [
    ['list'],
    ['html', { outputFolder: `${process.env.QA_REC_RUN_DIR}/html`, open: 'never' }],
    ['json', { outputFile: `${process.env.QA_REC_RUN_DIR}/results.json` }],
    ['./e2e/recepcionista/registry-reporter.mjs'],
  ],
  use: {
    baseURL: 'http://127.0.0.1:5188',
    browserName: 'chromium',
    channel: 'msedge',
    viewport: { width: 1440, height: 900 },
    screenshot: 'off',
    trace: 'off',
  },
});
