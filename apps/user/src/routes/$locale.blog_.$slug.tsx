import { createFileRoute, notFound } from "@tanstack/react-router";
import { GuideArticlePage } from "@/components/guides/GuideArticleView";
import { blogArticleHead, probeBlogArticle } from "@/lib/blog-seo.server";
import type { SeoLocale } from "@/seo/constants";

export const Route = createFileRoute("/$locale/blog_/$slug")({
  loader: async ({ params }) => {
    const locale = params.locale as SeoLocale;
    const probe = await probeBlogArticle(params.slug, locale);
    if (probe.status === "not_found") throw notFound();
    return {
      head: probe.status === "found" ? blogArticleHead(probe.article, params.slug, locale) : null,
    };
  },
  head: ({ loaderData, params }) =>
    loaderData?.head ?? { meta: [{ title: `${params.slug} | MySaloon Blog` }] },
  component: function LocaleBlogArticle() {
    const { slug, locale } = Route.useParams();
    return <GuideArticlePage locale={locale as SeoLocale} slug={slug} surface="blog" />;
  },
});
