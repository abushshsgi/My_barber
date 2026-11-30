import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const apiTarget = process.env.CONTENT_API_URL ?? "http://127.0.0.1:8000";
const adminPort = process.env.PLAYWRIGHT_ADMIN_PORT ?? "5173";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.PLAYWRIGHT_ADMIN_BASE_URL ?? `http://127.0.0.1:${adminPort}`,
    ...devices["Desktop Chrome"],
    trace: process.env.CI ? "on-first-retry" : "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: process.env.PLAYWRIGHT_SKIP_WEB_SERVER
    ? undefined
    : {
        cwd: repoRoot,
        command: `npm run dev -w admin-web -- --port ${adminPort} --host 127.0.0.1`,
        url: `http://127.0.0.1:${adminPort}`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        env: {
          ...process.env,
          DEV_API_TARGET: apiTarget,
        },
      },
  outputDir: "test-results",
  reporter: process.env.CI
    ? [
        ["list"],
        ["junit", { outputFile: "test-results/junit.xml" }],
        ["html", { open: "never" }],
      ]
    : "list",
});