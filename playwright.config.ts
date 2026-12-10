import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against the production build served by `astro preview`.
 * BASE_PATH is honoured so the same suite can validate the GitHub Pages (/HHT/) build.
 */
const PORT = Number(process.env.E2E_PORT ?? 4321);
// E2E_SUBPATH=1 → build + test the GitHub Pages variant under /HHT/ (env-safe on Git Bash).
const rawBase = process.env.E2E_SUBPATH === '1' ? '/HHT' : (process.env.BASE_PATH ?? '/');
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
// E2E_PREBUILT=1 → serve the existing dist/ (CI tests the exact artifact it deploys) instead of rebuilding.
const build = process.env.E2E_PREBUILT === '1' ? '' : 'npm run build && ';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  ...(process.env.CI ? { workers: 2 } : {}),
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  timeout: 45_000,
  use: {
    baseURL: `http://localhost:${PORT}${base}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: `${build}npx astro preview --port ${PORT}`,
    url: `http://localhost:${PORT}${base}`,
    // Never silently test a stale build: reuse only when explicitly asked (E2E_REUSE=1).
    reuseExistingServer: process.env.E2E_REUSE === '1',
    timeout: 240_000,
    env: { BASE_PATH: base },
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
