import path from "node:path";
import { test, expect } from "@playwright/test";

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const OUT = process.env.BLOG_V340_SCREENSHOT_DIR ?? "test-results/blog-v340";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 1024, height: 768 },
  { name: "mobile", width: 390, height: 844 },
] as const;

async function shot(page: import("@playwright/test").Page, file: string) {
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
}

for (const vp of VIEWPORTS) {
  test(`blog index ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${BASE}/blog`, { waitUntil: "networkidle" });
    await shot(page, `blog-index-${vp.name}.png`);
    expect(page.url()).toContain("/blog");
  });
}