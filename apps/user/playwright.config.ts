import { defineConfig, devices } from "@playwright/test";

const scannerApi = process.env.PLAYWRIGHT_API_URL ?? "http://127.0.0.1:8003";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    ...devices["Pixel 7"],
  },
  webServer: process.env.PLAYWRIGHT_SKIP_WEB_SERVER
    ? undefined
    : {
        command: "npm run dev -- --port 3000",
        url: "http://127.0.0.1:3000",
        reuseExistingServer: true,
        timeout: 120_000,
        env: {
          ...process.env,
          CONTENT_API_URL: scannerApi,
          CONTENT_DRAFT_PREVIEW: process.env.CONTENT_DRAFT_PREVIEW ?? "",
          API_UPSTREAM_URL: process.env.API_UPSTREAM_URL ?? scannerApi,
          DEV_API_TARGET: process.env.DEV_API_TARGET ?? scannerApi,
        },
      },
});