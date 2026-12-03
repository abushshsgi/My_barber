import { createFileRoute } from "@tanstack/react-router";
import { BlogDiscovery } from "@/components/blog/BlogDiscovery";
import { blogIndexHead } from "@/lib/blog-seo.server";
import type { SeoLocale } from "@/seo/constants";

export const Route = createFileRoute("/$locale/blog_/category/$category")({
  head: ({ params }) => blogIndexHead(params.locale as SeoLocale),
  component: function LocaleBlogCategory() {
    const { locale, category } = Route.useParams();
    return (
      <BlogDiscovery locale={locale as SeoLocale} surface="blog" initialCategory={category} />
    );
  },
});