import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAdminContentFeatured, patchAdminContentFeatured } from "@/lib/admin-api";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/content/homepage")({
  component: ContentHomepagePage,
});

function ContentHomepagePage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "content", "featured"], queryFn: () => fetchAdminContentFeatured() });
  const patch = useMutation({
    mutationFn: patchAdminContentFeatured,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "content", "featured"] });
      toast.success("Tanlangan yangilandi");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <AdminSectionCard
      title="Blog bosh sahifa"
      description="Tanlangan maqolalar va homepage_rank — public /blog tartibiga ta'sir qiladi."
    >
      <AdminQueryBoundary isLoading={q.isLoading} isError={q.isError} error={q.error} onRetry={() => void q.refetch()}>
        {q.data ? (
          <ul className="space-y-3">
            {q.data.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3">
                <span className="min-w-0 flex-1 text-sm font-medium">{row.title}</span>
                <span className="text-xs text-muted-foreground">
                  {row.locale.toUpperCase()} · {row.slug}
                </span>
                <Input
                  type="number"
                  className="h-9 w-20"
                  defaultValue={row.homepage_rank}
                  onBlur={(e) =>
                    patch.mutate({
                      article_id: row.id,
                      homepage_rank: Number(e.target.value) || 0,
                      is_featured: true,
                    })
                  }
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => patch.mutate({ article_id: row.id, is_featured: false, homepage_rank: 0 })}
                >
                  Olib tashlash
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Tanlangan maqola yo&apos;q — maqola tahririda belgilang.</p>
        )}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}