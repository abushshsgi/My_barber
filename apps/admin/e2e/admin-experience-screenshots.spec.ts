import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

const SCREENSHOT_DIR = process.env.ADMIN_BATCH_C_SCREENSHOT_DIR ?? "";
const ROUTES = [
  "/admin",
  "/admin/ai-control",
  "/admin/ai-control/models",
  "/admin/morph-ai/queue",
  "/admin/morph-ai/errors",
  "/admin/content/ai-jobs",
  "/admin/parvarish",
  "/admin/parvarish/verification",
  "/admin/finance",
  "/admin/statistics",
  "/admin/hisob-raqam",
  "/admin/users",
  "/admin/salons",
  "/admin/subscriptions",
  "/admin/academy/guides",
] as const;

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "390", width: 390, height: 844 },
] as const;

async function shot(page: Page, fileName: string) {
  if (!SCREENSHOT_DIR) return;
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${fileName}.png`),
    fullPage: true,
  });
}

test.describe("admin batch C screenshots", () => {
  test.skip(!SCREENSHOT_DIR, "Set ADMIN_BATCH_C_SCREENSHOT_DIR to capture PNGs");

  for (const route of ROUTES) {
    for (const vp of VIEWPORTS) {
      test(`${route} @ ${vp.name}px`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(route, { waitUntil: "networkidle" });
        await expect(page.locator("body")).toBeVisible();
        const slug = route.replace(/\//g, "_").replace(/^_/, "") || "home";
        await shot(page, `${slug}__${vp.name}`);
      });
    }
  }
});