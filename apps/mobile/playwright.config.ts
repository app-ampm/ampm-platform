import { defineConfig, devices } from "@playwright/test";

import { API_PORT, API_URL, PORTAL_PORT, PORTAL_URL, REPO_ROOT } from "./e2e/support/local-copy";

/**
 * The portal in a real browser (D-470): the pages each role uses, read by the accessibility checker at a desk and on a
 * phone. Run with `pnpm --filter mobile test:e2e` (docs/CONTRIBUTING.md); CI runs it on every change to the app.
 *
 * - The API runs from the repository with apps/api/.env (the local database, IDENTITY_PROVIDER=local) on a port of its
 *   own. The people are the seeded ones, and the tests only read.
 * - The portal is exported as it goes live and served as the web server serves it; the tests come with a session.
 * - The browser is the machine's Google Chrome; `PLAYWRIGHT_BROWSER=chromium` uses Playwright's own build instead.
 */
const browser = process.env["PLAYWRIGHT_BROWSER"] === "chromium" ? {} : { channel: "chrome" };

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  workers: 3,
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "./test-results",
  use: { baseURL: PORTAL_URL, trace: "retain-on-failure", ...browser },
  projects: [
    { name: "desk", use: { viewport: { width: 1280, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"], ...browser } },
  ],
  webServer: [
    {
      command: "pnpm --filter api start",
      cwd: REPO_ROOT,
      url: `${API_URL}/health`,
      env: { PORT: String(API_PORT), CORS_ORIGINS: PORTAL_URL },
      reuseExistingServer: true,
      timeout: 240_000,
    },
    {
      command: "pnpm run e2e:portal",
      url: PORTAL_URL,
      env: {
        EXPO_NO_DOTENV: "1",
        EXPO_PUBLIC_API_URL: API_URL,
        PORTAL_PORT: String(PORTAL_PORT),
      },
      reuseExistingServer: true,
      timeout: 300_000,
    },
  ],
});
