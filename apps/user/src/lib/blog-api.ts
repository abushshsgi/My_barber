import { resolveFetchBase } from "@/lib/api/base-url";
import type { GuideCard } from "@/lib/guide-discovery";

export type ArticleListPage = {
  results: GuideCard[];
  count: number;
  page: number;
  page_size: number;
  has_next: boolean;
};

export async function fetchEditorialArticles(params: {
  locale: string;
  page?: number;
  pageSize?: number;
  category?: string;
  q?: string;
  featured?: boolean;
}): Promise<ArticleListPage | GuideCard[]> {
  const sp = new URLSearchParams({ locale: params.locale });
  if (params.category) sp.set("category", params.category);
  if (params.q) sp.set("q", params.q);
  if (params.featured) sp.set("featured", "1");
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("page_size", String(params.pageSize));

  const res = await fetch(`${resolveFetchBase("")}/api/v1/content/articles/?${sp}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`articles ${res.status}`);
  const body = await res.json();
  if (Array.isArray(body)) {
    return body.filter((row: GuideCard) => row.slug && row.title);
  }
  return {
    ...body,
    results: (body.results as GuideCard[]).filter((row) => row.slug && row.title),
  } as ArticleListPage;
}

export type AuthorProfile = {
  slug: string;
  display_name: string;
  bio: string;
  role: string;
  locale: string;
  articles: GuideCard[];
  article_count: number;
};

export async function fetchAuthorProfile(
  authorSlug: string,
  locale: string,
): Promise<AuthorProfile> {
  const res = await fetch(
    `${resolveFetchBase("")}/api/v1/content/authors/${encodeURIComponent(authorSlug)}/?locale=${encodeURIComponent(locale)}`,
    { headers: { Accept: "application/json" } },
  );
  if (!res.ok) throw new Error(`author ${res.status}`);
  return res.json() as Promise<AuthorProfile>;
}

export async function subscribeNewsletter(input: {
  email: string;
  locale: string;
  visitorKey: string;
  sourcePath: string;
}): Promise<void> {
  const res = await fetch(`${resolveFetchBase("")}/api/v1/content/newsletter/subscribe/`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      locale: input.locale,
      visitor_key: input.visitorKey,
      source_path: input.sourcePath,
      consent_text: "Editorial newsletter opt-in on blog",
    }),
  });
  if (!res.ok) throw new Error(`newsletter ${res.status}`);
}
