import {
  fetchGuideArticleSeo,
  guideAlternates,
  guideNotFoundHead,
  probeGuideArticle,
  type GuideArticleProbe,
  type GuideArticleSeo,
} from "@/lib/guide-seo.server";
import { buildDynamicHead } from "@/seo/build-head";
import { SITE_ORIGIN, type SeoLocale } from "@/seo/constants";
import { editorialCanonicalArticle, editorialCanonicalIndex } from "@/lib/editorial-paths";
export type { GuideArticleProbe, GuideArticleSeo };

export const probeBlogArticle = probeGuideArticle;
export const fetchBlogArticleSeo = fetchGuideArticleSeo;

const INDEX_COPY: Record<SeoLocale, { title: string; description: string }> = {
  uz: {
    title: "Blog — tahririyat va o'sish | mysaloon.uz",
    description: "Mahsulot yangiliklari, parvarish, AI va MySaloon tahririyati.",
  },
  ru: {
    title: "Блог — редакция и рост | mysaloon.uz",
    description: "Новости продукта, уход, AI и редакция MySaloon.",
  },
  en: {
    title: "Blog — editorial & growth | mysaloon.uz",
    description: "Product updates, hair care, AI, and MySaloon editorial.",
  },
};

export function blogIndexHead(locale: SeoLocale) {
  const copy = INDEX_COPY[locale];
  const locales: SeoLocale[] = ["uz", "ru", "en"];
  const canonical = `${SITE_ORIGIN}${editorialCanonicalIndex(locale)}`;
  return buildDynamicHead({
    title: copy.title,
    description: copy.description,
    canonical,
    alternates: [
      ...locales.map((item) => ({
        rel: "alternate",
        href: `${SITE_ORIGIN}${editorialCanonicalIndex(item)}`,
        hrefLang: item,
      })),
      {
        rel: "alternate",
        href: `${SITE_ORIGIN}${editorialCanonicalIndex("uz")}`,
        hrefLang: "x-default",
      },
    ],
  });
}

export function blogArticleHead(article: GuideArticleSeo, slug: string, locale: SeoLocale) {
  const canonical = `${SITE_ORIGIN}${editorialCanonicalArticle(slug, locale)}`;
  return buildDynamicHead({
    title: article.seoTitle,
    description: article.metaDescription,
    canonical,
    image: article.coverImage,
    imageAlt: article.coverAlt,
    imageWidth: article.coverWidth || null,
    imageHeight: article.coverHeight || null,
    ogType: "article",
    noindex: article.publishedLocales.length === 0,
    alternates: guideAlternates(slug, article.publishedLocales),
  });
}

export function blogNotFoundHead(locale: SeoLocale) {
  return guideNotFoundHead(locale);
}

export function guidesLegacyCanonicalNote(slug: string, locale: SeoLocale): string {
  return `${SITE_ORIGIN}${editorialCanonicalArticle(slug, locale)}`;
}

export function guidesLegacyIndexCanonical(locale: SeoLocale): string {
  return `${SITE_ORIGIN}${editorialCanonicalIndex(locale)}`;
}
