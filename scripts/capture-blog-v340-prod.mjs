import fs from "node:fs";
import path from "node:path";
import { chromium, devices } from "playwright";

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "https://mysaloon.uz";
const ADMIN = process.env.PLAYWRIGHT_ADMIN_BASE_URL ?? "https://admin.mysaloon.uz";
const OUT = process.env.BLOG_V340_SCREENSHOT_DIR ?? "docs/releases/v3.4.0-screenshots";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 1024, height: 768 },
  { name: "mobile", width: 390, height: 844 },
];

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
  ...devices["Desktop Chrome"],
    viewport: { width: vp.width, height: vp.height },
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/blog`, { waitUntil: "load", timeout: 60_000 });
  await page.screenshot({ path: path.join(OUT, `blog-index-${vp.name}.png`), fullPage: true });
  await context.close();
}

const token = process.env.PLAYWRIGHT_ADMIN_TOKEN;
if (token) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript((access) => {
    localStorage.setItem("mybarber_admin_access", access);
  }, token);
  for (const sub of ["media", "seo-analytics"]) {
    await page.goto(`${ADMIN}/admin/content/${sub}`, { waitUntil: "load", timeout: 60_000 });
    await page.screenshot({
      path: path.join(OUT, `admin-content-${sub}-desktop.png`),
      fullPage: true,
    });
  }
  await context.close();
}

await browser.close();
console.log(`Screenshots written to ${OUT}`);