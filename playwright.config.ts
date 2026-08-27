import { defineConfig, devices } from '@playwright/test';

/**
 * Two independent suites live in this project:
 *   - tests/ui   → browser tests against the SauceDemo storefront
 *   - tests/api  → HTTP tests against the restful-booker API (no browser needed)
 *
 * They are separated into projects so the API suite does not pay the cost of
 * launching a browser, and so the UI suite can be run across a browser matrix
 * in CI without multiplying the API runs.
 */

const UI_BASE_URL = process.env.UI_BASE_URL ?? 'https://www.saucedemo.com';
const API_BASE_URL = process.env.API_BASE_URL ?? 'https://restful-booker.herokuapp.com';

export default defineConfig({
  testDir: './tests',

  /* Fail the build on CI if a test.only was committed by accident. */
  forbidOnly: !!process.env.CI,

  /* Retry on CI only. Locally a flaky test should be visible, not hidden. */
  retries: process.env.CI ? 2 : 0,

  /* Opt out of parallel execution inside a file; parallelise across files. */
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,

  timeout: 30_000,
  expect: { timeout: 7_000 },

  reporter: process.env.CI
    ? [['html', { open: 'never' }], ['github'], ['list']]
    : [['html', { open: 'never' }], ['list']],

  use: {
    /* Capture diagnostics only when something actually fails. */
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
  },

  projects: [
    {
      name: 'api',
      testDir: './tests/api',
      use: {
        baseURL: API_BASE_URL,
        extraHTTPHeaders: { 'Content-Type': 'application/json' },
      },
    },
    {
      name: 'chromium',
      testDir: './tests/ui',
      use: { ...devices['Desktop Chrome'], baseURL: UI_BASE_URL },
    },
    {
      name: 'firefox',
      testDir: './tests/ui',
      use: { ...devices['Desktop Firefox'], baseURL: UI_BASE_URL },
    },
    {
      name: 'webkit',
      testDir: './tests/ui',
      use: { ...devices['Desktop Safari'], baseURL: UI_BASE_URL },
    },
    /*
     * No mobile project. A Pixel profile runs the same Chromium engine as the
     * desktop project above, and measured against this target it reproduced the
     * chromium result exactly on every run — it never yielded a distinct signal.
     * Genuine mobile risk is a WebKit concern, which the webkit project already
     * covers. Every project defined here is in the CI matrix.
     */
  ],
});
