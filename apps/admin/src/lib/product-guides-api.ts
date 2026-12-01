import { apiJson } from "@/lib/api";

export async function fetchProductGuidesHelp() {
  return apiJson<{
    categories: { id: string; guides: Array<{ stable_id: string; title: string; description: string }> }[];
  }>("/api/v1/product-guides/help-center/?audience=admin&locale=uz");
}

export async function fetchProductGuidesAdminList() {
  return apiJson<{ guides: Array<Record<string, unknown>> }>("/api/v1/admin/product-guides/");
}

export type SeoAnalyticsOverview = {
  connections: {
    gsc: { state: string; property: string; reason: string };
    ga4: { state: string; property: string; reason: string };
  };
  gsc_recent: unknown[];
  ga4_recent: unknown[];
  gsc_metrics?: unknown[];
  ga4_metrics?: unknown[];
  article_performance?: unknown[];
  sync_runs?: unknown[];
  gsc_last_sync?: string | null;
  ga4_last_sync?: string | null;
  last_updated?: string;
};

export async function fetchSeoAnalyticsOverview(): Promise<SeoAnalyticsOverview> {
  return apiJson<SeoAnalyticsOverview>("/api/v1/admin/content/analytics/overview/");
}