import { createFileRoute, notFound } from "@tanstack/react-router";
import { GuideArticlePage } from "@/components/guides/GuideArticleView";
import { blogArticleHead, probeBlogArticle } from "@/lib/blog-seo.server";

export const Route = createFileRoute("/blog_/$slug")({
  loader: async ({ params }) => {
    const probe = await probeBlogArticle(params.slug, "uz");
    if (probe.status === "not_found") throw notFound();
    return {
      head: probe.status === "found" ? blogArticleHead(probe.article, params.slug, "uz") : null,
    };
  },
  head: ({ loaderData, params }) =>
    loaderData?.head ?? { meta: [{ title: `${params.slug} | MySaloon Blog` }] },
  component: function BlogArticleRoute() {
    const { slug } = Route.useParams();
    return <GuideArticlePage locale="uz" slug={slug} surface="blog" />;
  },
});
