import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const API = process.env.CONTENT_API_URL ?? "http://127.0.0.1:8000";
const BASE = process.env.PLAYWRIGHT_ADMIN_BASE_URL ?? "http://127.0.0.1:5175";
const EMAIL = process.env.PLAYWRIGHT_ADMIN_EMAIL ?? "content-e2e@mysaloon.test";
const PASS = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? "ContentE2eTest1!";
const DIR =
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
];

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "390", width: 390, height: 844 },
];

async function main() {
  fs.mkdirSync(DIR, { recursive: true });
  const login = await fetch(`${API}/api/v1/admin/auth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASS }),
  });
  if (!login.ok) throw new Error(`auth ${login.status}: ${await login.text()}`);
  const { access } = await login.json();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addInitScript((token) => {
    localStorage.setItem("mybarber_admin_access", token);
    localStorage.setItem("mybarber_admin_refresh", "e2e-refresh");
  }, access);
  const page = await context.newPage();

  for (const route of ROUTES) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(600);
      const slug = route.replace(/\//g, "_").replace(/^_/, "") || "home";
      const file = path.join(DIR, `${slug}__${vp.name}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log("wrote", file);
    }
  }

  await browser.close();
  console.log("done", DIR);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});