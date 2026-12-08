import { defineConfig } from '@playwright/test';
const port = process.env.QA_FISIO_FRONTEND_PORT || '5187';
export default defineConfig({
  testDir: './e2e/fisioterapeuta', testMatch: '**/*.spec.js',
  timeout: 25000, expect: { timeout: 7000 }, retries: 0, workers: 1,
  outputDir: `${process.env.QA_FISIO_RUN_DIR}/test-results`,
  reporter: [['list'], ['html', { outputFolder: `${process.env.QA_FISIO_RUN_DIR}/html`, open: 'never' }],
    ['json', { outputFile: `${process.env.QA_FISIO_RUN_DIR}/results.json` }],
    ['./e2e/fisioterapeuta/registry-reporter.mjs']],
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: 'chromium', channel: 'msedge',
    viewport: { width: 1440, height: 900 }, screenshot: 'off', trace: 'off' },
});
