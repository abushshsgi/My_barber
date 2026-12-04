import type { SeoLocale } from "@/seo/constants";
import { localizedPath as pathForLocale } from "@/seo/url";

export type EditorialSurface = "blog" | "guides";

export function editorialBase(surface: EditorialSurface): string {
  return surface === "blog" ? "/blog" : "/guides";
}

export function editorialIndexPath(locale: SeoLocale, surface: EditorialSurface = "blog"): string {
  return pathForLocale(editorialBase(surface), locale);
}

export function editorialArticlePath(
  slug: string,
  locale: SeoLocale,
  surface: EditorialSurface = "blog",
): string {
  return pathForLocale(`${editorialBase(surface)}/${slug}`, locale);
}

/** Canonical public URL for SEO — always /blog. */
export function editorialCanonicalIndex(locale: SeoLocale): string {
  return pathForLocale("/blog", locale);
}

export function editorialCanonicalArticle(slug: string, locale: SeoLocale): string {
  return pathForLocale(`/blog/${slug}`, locale);
}
