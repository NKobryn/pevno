import { defineConfig, devices } from '@playwright/test';

const CI = Boolean(process.env.CI);

/**
 * A real browser against the real API, PostgreSQL and Redis. Locally it reuses
 * a running `npm run dev`; in CI it starts the production builds.
 */
export default defineConfig({
  testDir: './e2e',
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3200',
    locale: 'uk-UA',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: CI ? 'npm run start:prod' : 'npm run start:dev',
      cwd: '../api',
      url: 'http://localhost:4200/api/health',
      reuseExistingServer: !CI,
    },
    {
      command: CI ? 'npm run start' : 'npm run dev',
      url: 'http://localhost:3200',
      reuseExistingServer: !CI,
    },
  ],
});
