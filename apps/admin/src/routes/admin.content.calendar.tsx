import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentArticles } from "@/lib/admin-api";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin/content/calendar")({
  component: ContentCalendarPlaceholder,
});

function ContentCalendarPlaceholder() {
  const list = useQuery({
    queryKey: ["admin", "content", "calendar"],
    queryFn: () => fetchAdminContentArticles({ page: 1 }),
  });

  if (list.isLoading) return <CardSkeleton className="h-48" />;

  const scheduled: Array<{ slug: string; locale: string; at: string; title: string }> = [];
  for (const g of list.data?.results ?? []) {
    for (const [loc, cell] of Object.entries(g.locales)) {
      if (cell.scheduled_publish_at) {
        scheduled.push({
          slug: g.slug,
          locale: loc,
          at: cell.scheduled_publish_at,
          title: cell.title,
        });
      }
    }
  }
  scheduled.sort((a, b) => a.at.localeCompare(b.at));

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-semibold">Kontent kalendari</h1>
      <p className="text-sm text-muted-foreground">
        P0: rejalashtirilgan nashrlar ro&apos;yxati. To&apos;liq kalendar va background job — P2 (scheduler ADR).
      </p>
      {!scheduled.length ? (
        <EmptyState title="Rejalashtirilgan maqola yo'q" description="Workflow → schedule orqali belgilanadi." />
      ) : (
        <ul className="space-y-2">
          {scheduled.map((s) => (
            <li key={`${s.slug}-${s.locale}`} className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
              <span>
                {s.title} <Badge variant="outline">{s.locale}</Badge>
              </span>
              <time className="text-sm text-muted-foreground">{new Date(s.at).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}