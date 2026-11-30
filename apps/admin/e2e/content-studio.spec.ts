import path from "node:path";
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const API = process.env.CONTENT_API_URL ?? "http://127.0.0.1:8000";
const ADMIN_EMAIL = process.env.PLAYWRIGHT_ADMIN_EMAIL ?? "content-e2e@mysaloon.test";
const ADMIN_PASSWORD = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? "ContentE2eTest1!";
const EDITOR_EMAIL = process.env.PLAYWRIGHT_EDITOR_EMAIL ?? "content-e2e-editor@mysaloon.test";
const EDITOR_PASSWORD = process.env.PLAYWRIGHT_EDITOR_PASSWORD ?? "ContentE2eEditor1!";
const SCREENSHOT_DIR = process.env.CONTENT_STUDIO_SCREENSHOT_DIR ?? "";

const FIXTURE_SLUG = `e2e-content-studio-${Date.now()}`;

async function maybeShot(page: Page, name: string) {
  if (!SCREENSHOT_DIR) return;
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${name}.png`),
    fullPage: true,
  });
}

async function adminToken(
  request: APIRequestContext,
  email = ADMIN_EMAIL,
  password = ADMIN_PASSWORD,
) {
  const login = await request.post(`${API}/api/v1/admin/auth/token/`, {
    data: { email, password },
  });
  expect(login.ok(), await login.text()).toBeTruthy();
  const body = await login.json();
  return body.access as string;
}

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function seedArticle(request: APIRequestContext, token: string) {
  const res = await request.post(`${API}/api/v1/admin/content/articles/create/`, {
    headers: authHeaders(token),
    data: {
      slug: FIXTURE_SLUG,
      locale: "uz",
      category: "e2e",
      title: "E2E boshlang'ich sarlavha",
      seo_title: "E2E test | MySaloon",
      meta_description: "Content Studio Playwright lifecycle uchun izolyatsiya qilingan maqola.",
      excerpt: "E2E excerpt matni sinov uchun.",
      content: "# E2E\n\nPlaywright lifecycle body.",
      cover_alt: "E2E cover alt",
      cover_image_path: "https://mysaloon.uz/hairstyles/men/personas/irland/french-crop.webp",
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as { id: string; content_revision: number; slug: string };
}

async function setAuth(page: Page, token: string) {
  await page.addInitScript((access) => {
    localStorage.setItem("mybarber_admin_access", access);
    localStorage.setItem("mybarber_admin_refresh", "e2e-refresh");
  }, token);
}

test.describe.configure({ mode: "serial" });

test.describe("Content Studio admin lifecycle", () => {
  let token = "";
  let articleId = "";
  let revision = 1;

  test("login and overview metrics", async ({ page, request }) => {
    token = await adminToken(request);
    await setAuth(page, token);
    await page.goto("/admin/content");
    await expect(page.getByRole("heading", { name: /Content Studio/i })).toBeVisible();
    await expect(page.getByText(/Locale versiyalar/i)).toBeVisible();
    await maybeShot(page, "01-overview");
  });

  test("article list", async ({ page }) => {
    await setAuth(page, token);
    await page.goto("/admin/content/articles");
    await expect(page.getByRole("heading", { name: /Maqolalar/i })).toBeVisible();
    await maybeShot(page, "02-article-list");
  });

  test("create fixture via real admin API", async ({ request }) => {
    const created = await seedArticle(request, token);
    articleId = created.id;
    revision = created.content_revision;
    expect(articleId).toBeTruthy();
  });

  test("editor autosave and browser persistence", async ({ page, request, browser }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("E2E boshlang'ich");

    const titleInput = page.locator("label", { hasText: "Sarlavha" }).locator("..").locator("input");
    await titleInput.fill("E2E yangilangan sarlavha");
    const body = page.locator("textarea.font-mono");
    await body.fill("# E2E\n\nYangilangan matn serverda saqlanishi kerak.");
    await page.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Saqlandi")).toBeVisible({ timeout: 20_000 });

    const apiArticle = await request.get(`${API}/api/v1/admin/content/articles/${articleId}/`, {
      headers: authHeaders(token),
    });
    const json = await apiArticle.json();
    expect(json.title).toBe("E2E yangilangan sarlavha");
    revision = json.content_revision;

    await page.reload();
    await expect(titleInput).toHaveValue("E2E yangilangan sarlavha");

    const keys = await page.evaluate(() => ({
      access: localStorage.getItem("mybarber_admin_access"),
      article: localStorage.getItem("content_article_draft"),
    }));
    expect(keys.article).toBeNull();

    await page.evaluate(() => localStorage.clear());
    await setAuth(page, token);
    await page.reload();
    await expect(titleInput).toHaveValue("E2E yangilangan sarlavha");

    const ctx2 = await browser.newContext();
    const page2 = await ctx2.newPage();
    await setAuth(page2, token);
    await page2.goto(`/admin/content/articles/${articleId}`);
    await expect(page2.getByRole("heading", { level: 1 })).toContainText("E2E yangilangan");
    await ctx2.close();
    await maybeShot(page, "03-editor-uz");
  });

  test("translation duplicate locale", async ({ request, page }) => {
    const dup = await request.post(`${API}/api/v1/admin/content/articles/${articleId}/duplicate/`, {
      headers: authHeaders(token),
      data: { locale: "en" },
    });
    expect(dup.status(), await dup.text()).toBe(201);
    const enId = (await dup.json()).id as string;
    await setAuth(page, token);
    await page.goto(`/admin/content/translations/${FIXTURE_SLUG}`);
    await expect(page.getByText("EN", { exact: true })).toBeVisible();
    await page.goto(`/admin/content/articles/${enId}`);
    await maybeShot(page, "04-editor-en");
  });

  test("SEO validation and revision history", async ({ page, request }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);
    const seoRes = await request.post(`${API}/api/v1/admin/content/articles/${articleId}/seo/run/`, {
      headers: authHeaders(token),
    });
    expect(seoRes.status()).toBe(201);
    const runs = await request.get(`${API}/api/v1/admin/content/articles/${articleId}/seo/runs/`, {
      headers: authHeaders(token),
    });
    expect((await runs.json()).length).toBeGreaterThan(0);
    const revs = await request.get(`${API}/api/v1/admin/content/articles/${articleId}/revisions/`, {
      headers: authHeaders(token),
    });
    expect((await revs.json()).length).toBeGreaterThan(0);
    await maybeShot(page, "05-seo-validation");
  });

  test("publish snapshot republish and public HEAD", async ({ page, request }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);
    await page.getByRole("button", { name: "Tekshiruvga" }).click();
    await page.getByRole("button", { name: "Tasdiqlash" }).click();
    await page.getByRole("button", { name: "Nashr", exact: true }).click();
    const publishDialog = page.getByRole("alertdialog", { name: "Nashr qilish" });
    await expect(publishDialog).toBeVisible();
    await publishDialog.getByRole("button", { name: "Nashr qilish" }).click();
    await expect(publishDialog).toBeHidden({ timeout: 15_000 });
    await maybeShot(page, "06-publish-dialog");

    const publicRes = await request.get(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`);
    expect(publicRes.status()).toBe(200);
    expect((await publicRes.json()).title).toBe("E2E yangilangan sarlavha");
    const head = await request.fetch(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`, {
      method: "HEAD",
    });
    expect(head.status()).toBe(200);

    const list = await request.get(`${API}/api/v1/content/articles/?locale=uz`);
    const slugs = (await list.json()).map((r: { slug: string }) => r.slug);
    expect(slugs).toContain(FIXTURE_SLUG);

    const patch = await request.patch(`${API}/api/v1/admin/content/articles/${articleId}/`, {
      headers: authHeaders(token),
      data: { title: "Nashrdan keyin ish jarayoni", expected_revision: revision },
    });
    expect(patch.ok()).toBeTruthy();
    revision += 1;

    const stillOld = await request.get(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`);
    expect((await stillOld.json()).title).toBe("E2E yangilangan sarlavha");

    await request.post(`${API}/api/v1/admin/content/articles/${articleId}/workflow/`, {
      headers: authHeaders(token),
      data: { action: "approve" },
    });
    const republish = await request.post(`${API}/api/v1/admin/content/articles/${articleId}/publish/`, {
      headers: authHeaders(token),
    });
    expect(republish.ok()).toBeTruthy();
    const after = await request.get(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`);
    expect((await after.json()).title).toBe("Nashrdan keyin ish jarayoni");
  });

  test("unpublish returns public 404", async ({ request, page }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);
    await page.getByRole("button", { name: "Nashrdan olish" }).click();
    const head = await request.fetch(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`, {
      method: "HEAD",
    });
    expect(head.status()).toBe(404);
  });

  test("editor role cannot publish via API", async ({ request }) => {
    const editorTok = await adminToken(request, EDITOR_EMAIL, EDITOR_PASSWORD);
    await request.post(`${API}/api/v1/admin/content/articles/${articleId}/workflow/`, {
      headers: authHeaders(token),
      data: { action: "approve" },
    });
    const deny = await request.post(`${API}/api/v1/admin/content/articles/${articleId}/publish/`, {
      headers: authHeaders(editorTok),
    });
    expect(deny.status()).toBe(403);
  });

  test("schedule stays offline until published", async ({ request }) => {
    await request.post(`${API}/api/v1/admin/content/articles/${articleId}/workflow/`, {
      headers: authHeaders(token),
      data: { action: "approve" },
    });
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const scheduled = await request.post(`${API}/api/v1/admin/content/articles/${articleId}/workflow/`, {
      headers: authHeaders(token),
      data: { action: "schedule", scheduled_publish_at: future },
    });
    expect(scheduled.ok(), await scheduled.text()).toBeTruthy();
    const headScheduled = await request.fetch(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`, {
      method: "HEAD",
    });
    expect(headScheduled.status()).toBe(404);
    const cancelled = await request.post(`${API}/api/v1/admin/content/articles/${articleId}/workflow/`, {
      headers: authHeaders(token),
      data: { action: "cancel_schedule" },
    });
    expect(cancelled.ok(), await cancelled.text()).toBeTruthy();
  });

  test("restore revision without auto publish", async ({ request }) => {
    const revs = await request.get(`${API}/api/v1/admin/content/articles/${articleId}/revisions/`, {
      headers: authHeaders(token),
    });
    const list = await revs.json();
    const target = list.find((r: { revision_number: number }) => r.revision_number < revision);
    expect(target).toBeTruthy();
    const restore = await request.post(
      `${API}/api/v1/admin/content/articles/${articleId}/revisions/${target.id}/restore/`,
      { headers: authHeaders(token) },
    );
    expect(restore.ok()).toBeTruthy();
    const head = await request.fetch(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`, {
      method: "HEAD",
    });
    expect(head.status()).toBe(404);
  });

  test("AI fixture review persists server-side", async ({ page, request }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);
    await page.getByRole("button", { name: /Tahrir tahlili/i }).click();
    const jobs = await request.get(`${API}/api/v1/admin/content/articles/${articleId}/ai/jobs/`, {
      headers: authHeaders(token),
    });
    expect((await jobs.json()).length).toBeGreaterThan(0);
    await maybeShot(page, "07-ai-review");
  });

  test("calendar and analytics disconnected states", async ({ page }) => {
    await setAuth(page, token);
    await page.goto("/admin/content/calendar");
    await maybeShot(page, "08-calendar");
    await page.goto("/admin/content/seo-analytics");
    await maybeShot(page, "09-analytics-disconnected");
  });
});