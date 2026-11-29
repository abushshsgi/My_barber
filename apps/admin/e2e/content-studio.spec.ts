import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const API = process.env.CONTENT_API_URL ?? "http://127.0.0.1:8000";
const ADMIN_EMAIL = process.env.PLAYWRIGHT_ADMIN_EMAIL ?? "content-e2e@mysaloon.test";
const ADMIN_PASSWORD = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? "ContentE2eTest1!";

const FIXTURE_SLUG = `e2e-content-studio-${Date.now()}`;

async function adminToken(request: APIRequestContext) {
  const login = await request.post(`${API}/api/v1/admin/auth/token/`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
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
  return (await res.json()) as { id: string; content_revision: number };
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

  test("overview loads backend metrics", async ({ page, request }) => {
    token = await adminToken(request);
    await setAuth(page, token);
    await page.goto("/admin/content");
    await expect(page.getByRole("heading", { name: /Content Studio/i })).toBeVisible();
    await expect(page.getByText(/Locale versiyalar/i)).toBeVisible();
  });

  test("article list route loads", async ({ page }) => {
    await setAuth(page, token);
    await page.goto("/admin/content/articles");
    await expect(page.getByRole("heading", { name: /Maqolalar/i })).toBeVisible();
  });

  test("create fixture via real admin API", async ({ request }) => {
    const created = await seedArticle(request, token);
    articleId = created.id;
    revision = created.content_revision;
    expect(articleId).toBeTruthy();
  });

  test("editor autosave persists to backend", async ({ page, request, browser }) => {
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
    expect(json.content).toContain("Yangilangan matn");
    revision = json.content_revision;

    await page.reload();
    await expect(titleInput).toHaveValue("E2E yangilangan sarlavha");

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
  });

  test("SEO validation and workflow through publish snapshot", async ({ page, request }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);

    const seoRes = await request.post(`${API}/api/v1/admin/content/articles/${articleId}/seo/run/`, {
      headers: authHeaders(token),
    });
    expect(seoRes.status()).toBe(201);

    await page.getByRole("button", { name: "Tekshiruvga" }).click();
    await page.getByRole("button", { name: "Tasdiqlash" }).click();

    await page.getByRole("button", { name: "Nashr", exact: true }).click();
    await page.getByRole("button", { name: "Nashr qilish" }).click();

    const publicRes = await request.get(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`);
    expect(publicRes.status()).toBe(200);
    expect((await publicRes.json()).title).toBe("E2E yangilangan sarlavha");

    const patch = await request.patch(`${API}/api/v1/admin/content/articles/${articleId}/`, {
      headers: authHeaders(token),
      data: {
        title: "Nashrdan keyin ish jarayoni",
        expected_revision: revision,
      },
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

  test("unpublish hides public article", async ({ request, page }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);
    await page.getByRole("button", { name: "Nashrdan olish" }).click();
    const head = await request.head(`${API}/api/v1/content/articles/${FIXTURE_SLUG}/?locale=uz`);
    expect(head.status()).toBe(404);
  });

  test("AI mock review persists server-side", async ({ page, request }) => {
    await setAuth(page, token);
    await page.goto(`/admin/content/articles/${articleId}`);
    await page.getByRole("button", { name: /AI tahlil/i }).click();
    await expect(page.getByText(/mock/i)).toBeVisible({ timeout: 10_000 });
    const jobs = await request.get(`${API}/api/v1/admin/content/articles/${articleId}/ai/jobs/`, {
      headers: authHeaders(token),
    });
    const jobList = await jobs.json();
    expect(jobList.length).toBeGreaterThan(0);
  });
});