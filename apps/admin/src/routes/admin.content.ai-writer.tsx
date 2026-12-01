import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentAiProviderStatus, fetchAdminContentArticles } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/content/ai-writer")({
  component: AiWriterPage,
});

const OPS = [
  "generate_draft",
  "generate_outline",
  "rewrite",
  "expand",
  "summarize",
  "seo_assist",
  "content_brief",
  "ad_copy",
];

function AiWriterPage() {
  const status = useQuery({
    queryKey: ["admin", "content", "ai-status"],
    queryFn: fetchAdminContentAiProviderStatus,
  });
  const articles = useQuery({
    queryKey: ["admin", "content", "articles", "picker"],
    queryFn: () => fetchAdminContentArticles({ page: 1, page_size: 20 }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">AI Writer</h1>
        <p className="text-sm text-muted-foreground">
          Maqola tahririchidagi AI panel orqali operatsiyalar bajariladi.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Provayder</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          {status.isLoading ? "…" : `${status.data?.state} · ${status.data?.provider} · ${status.data?.model}`}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Operatsiyalar</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {OPS.map((op) => (
            <span key={op} className="rounded-md border px-2 py-1 text-xs">
              {op}
            </span>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Maqola tanlang</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {(articles.data?.results ?? []).slice(0, 10).map((row) => {
            const cell = row.locales.uz ?? row.locales.en ?? Object.values(row.locales)[0];
            if (!cell) return null;
            return (
              <div key={row.slug} className="flex items-center justify-between gap-2 text-sm">
                <span>{row.title_primary}</span>
                <Button asChild size="sm" variant="outline">
                  <Link to="/admin/content/articles/$articleId" params={{ articleId: cell.id }}>
                    Tahrir
                  </Link>
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}