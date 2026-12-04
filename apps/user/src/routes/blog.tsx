import { createFileRoute } from "@tanstack/react-router";
import { BlogDiscovery } from "@/components/blog/BlogDiscovery";
import { blogIndexHead } from "@/lib/blog-seo.server";

export const Route = createFileRoute("/blog")({
  head: () => blogIndexHead("uz"),
  component: function BlogIndexPage() {
    return <BlogDiscovery locale="uz" surface="blog" />;
  },
});
