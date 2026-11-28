import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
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
          CONTENT_API_URL: process.env.CONTENT_API_URL ?? "https://api.mysaloon.uz",
          CONTENT_DRAFT_PREVIEW: process.env.CONTENT_DRAFT_PREVIEW ?? "",
          API_UPSTREAM_URL: process.env.API_UPSTREAM_URL ?? process.env.CONTENT_API_URL ?? "",
          DEV_API_TARGET: process.env.DEV_API_TARGET ?? process.env.CONTENT_API_URL ?? "",
        },
      },
});