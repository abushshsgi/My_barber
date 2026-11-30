import { expect, test } from "@playwright/test";
import path from "node:path";

const ARTICLES = [
  { slug: "virtual-soch-turmagini-sinab-korish", paths: ["uz", "ru", "en"] },
  { slug: "textured-crop-soch-turmagi", paths: ["uz", "ru", "en"] },
  { slug: "shampun-tarkibini-tekshirish", paths: ["uz", "ru", "en"] },
] as const;

const WIDTHS = [
  { label: "390", width: 390, height: 844 },
  { label: "768", width: 768, height: 1024 },
  { label: "1440", width: 1440, height: 900 },
];

function guidePath(locale: string, slug: string): string {
  const base = locale === "uz" ? `/guides/${slug}` : `/${locale}/guides/${slug}`;
  return `${base}?preview=1`;
}

test.describe("Phase 1 article preview screenshots", () => {
  test.skip(
    process.env.MYSALOON_CAPTURE_ARTICLE_SCREENSHOTS !== "1",
    "Set MYSALOON_CAPTURE_ARTICLE_SCREENSHOTS=1 with isolated :8001 API",
  );

  test.beforeAll(async () => {
    const base = (process.env.CONTENT_API_URL ?? "http://127.0.0.1:8002").replace(/\/+$/, "");
    const probe = await fetch(
      `${base}/api/v1/content/articles/virtual-soch-turmagini-sinab-korish/?locale=uz&preview=1`,
      { headers: { Accept: "application/json" } },
    );
    if (!probe.ok) {
      test.skip(true, "Draft preview API unavailable on configured upstream");
    }
  });

  for (const article of ARTICLES) {
    for (const locale of article.paths) {
      for (const vp of WIDTHS) {
        test(`${article.slug} ${locale} ${vp.label}px`, async ({ page }) => {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          const route = guidePath(locale, article.slug);
          await page.goto(route, { waitUntil: "networkidle", timeout: 60_000 });
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
          const outDir = path.join(
            process.cwd(),
            "..",
            "..",
            "docs",
            "content-seo-previews",
            vp.label,
          );
          await page.screenshot({
            path: path.join(outDir, `${locale}-${article.slug}-${vp.label}.png`),
            fullPage: true,
          });
        });
      }
    }
  }
});
