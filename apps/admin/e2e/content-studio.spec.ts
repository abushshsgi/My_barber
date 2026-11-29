import { test, expect } from "@playwright/test";

const API = process.env.CONTENT_API_URL ?? "http://127.0.0.1:8000";

async function adminToken(request: import("@playwright/test").APIRequestContext) {
  const email = process.env.PLAYWRIGHT_ADMIN_EMAIL ?? "content-e2e@mysaloon.test";
  const password = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? "ContentE2eTest1!";
  const login = await request.post(`${API}/api/v1/admin/auth/token/`, {
    data: { email, password },
  });
  if (!login.ok()) {
    test.skip(true, "Admin auth unavailable — seed isolated admin first");
  }
  const body = await login.json();
  return body.access as string;
}

test.describe("Content Studio admin E2E", () => {
  test("overview loads backend metrics", async ({ page, request }) => {
    const token = await adminToken(request);
    await page.addInitScript((access) => {
      localStorage.setItem("mybarber_admin_access", access);
      localStorage.setItem("mybarber_admin_refresh", "e2e-refresh");
    }, token);
    await page.goto("/admin/content");
    await expect(page.getByRole("heading", { name: /Content Studio/i })).toBeVisible();
    await expect(page.getByText(/Locale versiyalar/i)).toBeVisible();
  });
});