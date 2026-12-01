import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchAdminContentArticles, postAdminContentWorkflow } from "@/lib/admin-api";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/content/calendar")({
  component: ContentCalendarPage,
});

type ScheduledRow = {
  articleId: string;
  slug: string;
  locale: string;
  at: string;
  title: string;
};

function ContentCalendarPage() {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["admin", "content", "calendar"],
    queryFn: () => fetchAdminContentArticles({ page: 1, workflow: "scheduled" }),
  });

  const cancel = useMutation({
    mutationFn: (articleId: string) => postAdminContentWorkflow(articleId, "cancel_schedule"),
    onSuccess: () => {
      toast.success("Jadval bekor qilindi");
      void qc.invalidateQueries({ queryKey: ["admin", "content"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (list.isLoading) return <CardSkeleton className="h-48" />;

  const scheduled: ScheduledRow[] = [];
  for (const g of list.data?.results ?? []) {
    for (const [loc, cell] of Object.entries(g.locales)) {
      const row = cell as {
        id?: string;
        scheduled_publish_at?: string | null;
        title?: string;
      };
      if (row.scheduled_publish_at && row.id) {
        scheduled.push({
          articleId: row.id,
          slug: g.slug,
          locale: loc,
          at: row.scheduled_publish_at,
          title: row.title ?? g.title_primary,
        });
      }
    }
  }
  scheduled.sort((a, b) => a.at.localeCompare(b.at));

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <h1 className="font-heading text-2xl font-semibold">Kontent kalendari</h1>
      <p className="text-sm text-muted-foreground">
        Tasdiqlangan va jadvalga qo&apos;yilgan nashrlar. Bekor qilish workflow&apos;ni approved holatiga qaytaradi.
      </p>
      {!scheduled.length ? (
        <EmptyState title="Rejalashtirilgan maqola yo'q" description="Maqola workflow → schedule orqali belgilanadi." />
      ) : (
        <ul className="space-y-2">
          {scheduled.map((s) => (
            <li
              key={`${s.articleId}-${s.locale}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
            >
              <span>
                <Link
                  to="/admin/content/articles/$articleId"
                  params={{ articleId: s.articleId }}
                  className="font-medium hover:underline"
                >
                  {s.title}
                </Link>{" "}
                <Badge variant="outline">{s.locale}</Badge>
              </span>
              <div className="flex items-center gap-3">
                <time className="text-sm text-muted-foreground">{new Date(s.at).toLocaleString()}</time>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={cancel.isPending}
                  onClick={() => cancel.mutate(s.articleId)}
                >
                  Bekor qilish
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}