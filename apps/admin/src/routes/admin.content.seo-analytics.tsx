import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/admin/EmptyState";

export const Route = createFileRoute("/admin/content/seo-analytics")({
  component: ContentSeoAnalyticsPlaceholder,
});

function ContentSeoAnalyticsPlaceholder() {
  return (
    <EmptyState
      title="SEO analitika ulanmagan"
      description="Google Search Console va GA4 integratsiyasi P2 rejada. Bu yerda haqiqiy ma'lumot ko'rsatilmaydi."
    />
  );
}