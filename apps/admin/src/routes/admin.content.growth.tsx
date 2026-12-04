import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { fetchAdminContentGrowthOverview } from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin/content/growth")({
  component: ContentGrowthPage,
});

function ContentGrowthPage() {
  const q = useQuery({
    queryKey: ["admin", "content", "growth"],
    queryFn: fetchAdminContentGrowthOverview,
  });

  if (q.isLoading) return <CardSkeleton className="h-64" />;
  if (q.isError)
    return (
      <EmptyState
        title="Growth engine yuklanmadi"
        description={q.error instanceof Error ? q.error.message : "API xatosi"}
      />
    );
  const data = q.data;
  if (!data) return null;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">SEO Growth Engine</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Nashr navbati, readiness balli va first-party kontent samaradorligi. Nashr faqat inson tasdig&apos;i bilan.
        </p>
      </div>

      <section className="rounded-xl border border-border p-4">
        <h2 className="text-sm font-semibold">Navbat (draft)</h2>
        <ul className="mt-3 space-y-2">
          {(data.publishing_queue ?? []).slice(0, 12).map((row) => (
            <li key={row.article_id} className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant={row.publish_ready ? "default" : "secondary"}>
                {row.readiness_score}
              </Badge>
              <Link
                to="/admin/content/articles/$articleId"
                params={{ articleId: row.article_id }}
                className="font-medium hover:underline"
              >
                {row.title}
              </Link>
              <span className="text-muted-foreground">
                {row.slug} · {row.locale}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border p-4">
        <h2 className="text-sm font-semibold">Kontent samaradorligi (first-party)</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Maqola</th>
                <th className="py-2 pr-3">Ko&apos;rishlar</th>
                <th className="py-2">Readiness</th>
              </tr>
            </thead>
            <tbody>
              {(data.content_performance ?? []).slice(0, 15).map((row) => (
                <tr key={row.article_id} className="border-b border-border/60">
                  <td className="py-2 pr-3">
                    {row.title}{" "}
                    <span className="text-muted-foreground">
                      ({row.locale})
                    </span>
                  </td>
                  <td className="py-2 pr-3">{row.views}</td>
                  <td className="py-2">{row.readiness_score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}