import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { guideNotFoundHead, probeGuideArticle } from "./guide-seo.server";

describe("probeGuideArticle", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv("CONTENT_DRAFT_PREVIEW", "");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("returns not_found on API 404", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      status: 404,
      ok: false,
    }) as typeof fetch;
    await expect(probeGuideArticle("missing-slug", "uz")).resolves.toEqual({
      status: "not_found",
    });
  });

  it("returns unavailable on 503", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      status: 503,
      ok: false,
    }) as typeof fetch;
    await expect(probeGuideArticle("any", "uz")).resolves.toEqual({
      status: "unavailable",
    });
  });

  it("returns not_found for draft without preview", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({
        title: "Draft",
        status: "draft",
        published_locales: [],
      }),
    }) as typeof fetch;
    await expect(probeGuideArticle("draft-slug", "uz")).resolves.toEqual({
      status: "not_found",
    });
  });

  it("returns found for published article", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({
        title: "Live",
        seo_title: "Live | MySaloon",
        meta_description: "Desc",
        excerpt: "Excerpt",
        status: "published",
        published_at: "2026-01-01T00:00:00Z",
        published_locales: ["uz"],
      }),
    }) as typeof fetch;
    const probe = await probeGuideArticle("live-slug", "uz");
    expect(probe.status).toBe("found");
    if (probe.status === "found") {
      expect(probe.article.seoTitle).toBe("Live | MySaloon");
      expect(probe.article.publishedLocales).toEqual(["uz"]);
      expect(probe.article.isDraftPreview).toBe(false);
    }
  });
});

describe("guideNotFoundHead", () => {
  it("marks 404 guides as noindex", () => {
    const head = guideNotFoundHead("en");
    expect(head.meta.some((m) => m.name === "robots" && m.content?.includes("noindex"))).toBe(
      true,
    );
  });
});