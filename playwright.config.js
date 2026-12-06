import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';

const port = process.env.TEST_SERVER_PORT ?? '4173';
const baseURL = 'http://127.0.0.1:' + port;
const reportDirectory = process.env.TEST_REPORT_DIR;

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  reporter: reportDirectory
    ? [['list'], ['json', { outputFile: resolve(reportDirectory, 'playwright.json') }]]
    : 'list',
  outputDir: reportDirectory ? resolve(reportDirectory, 'e2e-artifacts') : 'test-results',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node src/server.js',
    url: baseURL,
    env: { PORT: port, HOST: '127.0.0.1', TASK_DB_PATH: ':memory:' },
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
