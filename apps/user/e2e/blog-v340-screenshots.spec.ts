import path from "node:path";
import { test, expect } from "@playwright/test";

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const ADMIN = process.env.PLAYWRIGHT_ADMIN_BASE_URL ?? "http://127.0.0.1:3001";
const OUT = process.env.BLOG_V340_SCREENSHOT_DIR ?? "test-results/blog-v340";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 1024, height: 768 },
  { name: "mobile", width: 390, height: 844 },
] as const;

const FIXTURE_SLUG = process.env.BLOG_QA_FIXTURE_SLUG ?? "v340-qa-editorial-fixture";

async function shot(page: import("@playwright/test").Page, file: string) {
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
}

for (const vp of VIEWPORTS) {
  test(`public blog index ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${BASE}/blog`, { waitUntil: "load", timeout: 60_000 });
    await shot(page, `blog-index-${vp.name}.png`);
    expect(page.url()).toContain("/blog");
  });

  test(`public blog article ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${BASE}/blog/${FIXTURE_SLUG}`, { waitUntil: "load", timeout: 60_000 });
    await shot(page, `blog-article-${vp.name}.png`);
  });
}

test("admin media library desktop", async ({ page }) => {
  const token = process.env.PLAYWRIGHT_ADMIN_TOKEN;
  test.skip(!token, "PLAYWRIGHT_ADMIN_TOKEN required for admin screenshots");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript((access) => {
    localStorage.setItem("mybarber_admin_access", access);
  }, token!);
  await page.goto(`${ADMIN}/admin/content/media`, { waitUntil: "load", timeout: 60_000 });
  await shot(page, "admin-content-media-desktop.png");
});

test("admin seo analytics desktop", async ({ page }) => {
  const token = process.env.PLAYWRIGHT_ADMIN_TOKEN;
  test.skip(!token, "PLAYWRIGHT_ADMIN_TOKEN required for admin screenshots");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript((access) => {
    localStorage.setItem("mybarber_admin_access", access);
  }, token!);
  await page.goto(`${ADMIN}/admin/content/seo-analytics`, { waitUntil: "load", timeout: 60_000 });
  await shot(page, "admin-seo-analytics-desktop.png");
});
