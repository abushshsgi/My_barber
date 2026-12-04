import { createFileRoute } from "@tanstack/react-router";
import { BlogDiscovery } from "@/components/blog/BlogDiscovery";
import { blogIndexHead } from "@/lib/blog-seo.server";

export const Route = createFileRoute("/blog_/category/$category")({
  head: () => blogIndexHead("uz"),
  component: function BlogCategoryPage() {
    const { category } = Route.useParams();
    return <BlogDiscovery locale="uz" surface="blog" initialCategory={category} />;
  },
});
