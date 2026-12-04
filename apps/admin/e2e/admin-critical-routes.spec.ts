import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const API = process.env.CONTENT_API_URL ?? "http://127.0.0.1:8000";
const ADMIN_EMAIL = process.env.PLAYWRIGHT_ADMIN_EMAIL ?? "content-e2e@mysaloon.test";
const ADMIN_PASSWORD = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? "ContentE2eTest1!";

const CRITICAL_ROUTES: Array<{ path: string; heading: RegExp }> = [
  { path: "/admin/content/seo-analytics", heading: /SEO analitika/i },
  { path: "/admin/academy", heading: /Admin Academy/i },
  { path: "/admin/academy/guides", heading: /Guide boshqaruvi/i },
  { path: "/admin/academy/guides/editor", heading: /Guide editor/i },
];

async function adminToken(request: APIRequestContext) {
  const login = await request.post(`${API}/api/v1/admin/auth/token/`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(login.ok(), await login.text()).toBeTruthy();
  const body = await login.json();
  return body.access as string;
}

async function setAuth(page: Page, token: string) {
  await page.addInitScript((access) => {
    localStorage.setItem("mybarber_admin_access", access);
    localStorage.setItem("mybarber_admin_refresh", "e2e-refresh");
  }, token);
}

test.describe("Admin critical routes (v3.5.0)", () => {
  test.beforeAll(async ({ request }) => {
    const token = await adminToken(request);
    expect(token.length).toBeGreaterThan(10);
  });

  for (const route of CRITICAL_ROUTES) {
    test(`direct URL: ${route.path}`, async ({ page, request }) => {
      const token = await adminToken(request);
      await setAuth(page, token);
      await page.goto(route.path, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(new RegExp(route.path.replace(/\//g, "\\/")));
      await expect(page.getByRole("heading", { name: route.heading })).toBeVisible({ timeout: 15_000 });
      expect(page.url()).not.toMatch(/\/admin$/);
    });

    test(`refresh preserves: ${route.path}`, async ({ page, request }) => {
      const token = await adminToken(request);
      await setAuth(page, token);
      await page.goto(route.path, { waitUntil: "domcontentloaded" });
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(new RegExp(route.path.replace(/\//g, "\\/")));
      await expect(page.getByRole("heading", { name: route.heading })).toBeVisible({ timeout: 15_000 });
    });
  }

  test("SEO analytics shows integration status without redirect", async ({ page, request }) => {
    const token = await adminToken(request);
    await setAuth(page, token);
    await page.goto("/admin/content/seo-analytics");
    await expect(page.getByText(/Google Search Console/i)).toBeVisible();
    await expect(page.getByText(/Google Analytics 4/i)).toBeVisible();
  });
});