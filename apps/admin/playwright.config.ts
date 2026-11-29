import { defineConfig, devices } from "@playwright/test";

const apiTarget = process.env.CONTENT_API_URL ?? "http://127.0.0.1:8000";
const adminPort = process.env.PLAYWRIGHT_ADMIN_PORT ?? "5173";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.PLAYWRIGHT_ADMIN_BASE_URL ?? `http://127.0.0.1:${adminPort}`,
    ...devices["Desktop Chrome"],
  },
  webServer: process.env.PLAYWRIGHT_SKIP_WEB_SERVER
    ? undefined
    : {
        command: `npm run dev -- --port ${adminPort}`,
        url: `http://127.0.0.1:${adminPort}`,
        reuseExistingServer: true,
        timeout: 120_000,
        env: {
          ...process.env,
          DEV_API_TARGET: apiTarget,
        },
      },
});