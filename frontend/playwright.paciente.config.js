import { defineConfig } from '@playwright/test';
import path from 'node:path';

const runDir = process.env.QA_PACIENTE_RUN_DIR || path.resolve('.qa-paciente-run');

export default defineConfig({
  testDir: './e2e/paciente',
  testMatch: '**/*.spec.js',
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  outputDir: path.join(runDir, 'test-results'),
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(runDir, 'html'), open: 'never' }],
    ['json', { outputFile: path.join(runDir, 'results.json') }],
  ],
  use: {
    baseURL: process.env.QA_PACIENTE_BASE_URL || 'http://localhost:5173',
    browserName: 'chromium',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'off',
    video: 'off',
    actionTimeout: 10000,
    navigationTimeout: 15000,
  },
});
