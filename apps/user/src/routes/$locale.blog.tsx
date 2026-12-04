import { createFileRoute } from "@tanstack/react-router";
import { BlogDiscovery } from "@/components/blog/BlogDiscovery";
import { blogIndexHead } from "@/lib/blog-seo.server";
import type { SeoLocale } from "@/seo/constants";

export const Route = createFileRoute("/$locale/blog")({
  head: ({ params }) => blogIndexHead(params.locale as SeoLocale),
  component: function LocaleBlogIndex() {
    const { locale } = Route.useParams();
    return <BlogDiscovery locale={locale as SeoLocale} surface="blog" />;
  },
});
