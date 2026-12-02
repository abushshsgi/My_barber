import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const API = process.env.CONTENT_API_URL ?? process.env.PLAYWRIGHT_ADMIN_API ?? "http://127.0.0.1:8000";
const ADMIN_EMAIL = process.env.PLAYWRIGHT_ADMIN_EMAIL ?? "content-e2e@mysaloon.test";
const ADMIN_PASSWORD = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? "ContentE2eTest1!";
const SCREENSHOT_DIR =
  process.env.ADMIN_BATCH_C_SCREENSHOT_DIR ??
  path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "test-results", "batch-c-screenshots");

const ROUTES = [
  "/admin",
  "/admin/ai-control",
  "/admin/ai-control/models",
  "/admin/morph-ai/queue",
  "/admin/morph-ai/errors",
  "/admin/content/ai-jobs",
  "/admin/content/articles",
  "/admin/parvarish",
  "/admin/parvarish/verification",
  "/admin/finance",
  "/admin/finance/qr-payments",
  "/admin/statistics",
  "/admin/hisob-raqam",
  "/admin/users",
  "/admin/salons",
  "/admin/barbers",
  "/admin/bookings",
  "/admin/subscriptions",
  "/admin/academy/guides",
] as const;

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "390", width: 390, height: 844 },
] as const;

async function adminToken(request: APIRequestContext) {
  const login = await request.post(`${API}/api/v1/admin/auth/token/`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(login.ok(), await login.text()).toBeTruthy();
  return (await login.json()).access as string;
}

async function setAuth(page: Page, token: string) {
  await page.addInitScript((access) => {
    localStorage.setItem("mybarber_admin_access", access);
    localStorage.setItem("mybarber_admin_refresh", "e2e-refresh");
  }, token);
}

async function shot(page: Page, fileName: string) {
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${fileName}.png`),
    fullPage: true,
  });
}

test.describe.configure({ mode: "serial" });

test.describe("admin v3.3.0 batch C verify + screenshots", () => {
  let token = "";

  test.beforeAll(async ({ playwright }) => {
    const request = await playwright.request.newContext();
    token = await adminToken(request);
    await request.dispose();
  });

  test.beforeEach(async ({ page }) => {
    await setAuth(page, token);
  });

  test("workflow smoke: finance QR, verification, morph queue, content AI jobs", async ({ page }) => {
    await page.goto("/admin/finance/qr-payments");
    await expect(page.getByText(/QR to'lovlar/i)).toBeVisible();

    await page.goto("/admin/parvarish/verification");
    await expect(page.getByText(/Mahsulot tekshiruvi/i)).toBeVisible();

    await page.goto("/admin/morph-ai/queue");
    await expect(page.getByText(/Try-on navbat/i)).toBeVisible();

    await page.goto("/admin/content/ai-jobs");
    await expect(page.getByText(/Navbat va worker/i)).toBeVisible();
  });

  for (const route of ROUTES) {
    for (const vp of VIEWPORTS) {
      test(`screenshot ${route} @ ${vp.name}px`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await expect(page.locator("body")).toBeVisible();
        await page.waitForTimeout(800);
        const slug = route.replace(/\//g, "_").replace(/^_/, "") || "home";
        await shot(page, `${slug}__${vp.name}`);
      });
    }
  }
});