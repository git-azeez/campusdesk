import { defineConfig, devices } from '@playwright/test';

/**
 * CampusDesk UAT configuration.
 *
 * The suite drives the Next.js dev server end-to-end; it expects the API to be
 * running separately on http://localhost:4000 (this config never starts or stops
 * it). Artifacts land in gitignored paths: test-results/, playwright-report/ and
 * playwright/.cache/.
 */
export default defineConfig({
  testDir: './playwright',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'en-GB',
    timezoneId: 'Europe/London',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
