import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/money-manager/';

// Tests run against the production build, exactly as it will be deployed.
export default defineConfig({
  testDir: './e2e',
  timeout: 15_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: url, trace: 'on-first-retry' },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url,
    // A pretend server, answered by e2e/helpers.ts.
    env: { VITE_SUPABASE_URL: 'https://supabase.test' },
    reuseExistingServer: false,
  },
});
