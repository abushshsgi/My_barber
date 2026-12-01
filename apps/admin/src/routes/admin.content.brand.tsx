import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminBrandKnowledge,
  postAdminBrandKnowledgeApprove,
  postAdminBrandKnowledgeSeed,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/content/brand")({
  component: BrandIntelligencePage,
});

function BrandIntelligencePage() {
  const qc = useQueryClient();
  const entries = useQuery({
    queryKey: ["admin", "content", "brand"],
    queryFn: () => fetchAdminBrandKnowledge(),
  });
  const seed = useMutation({
    mutationFn: postAdminBrandKnowledgeSeed,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "content", "brand"] }),
  });
  const approve = useMutation({
    mutationFn: postAdminBrandKnowledgeApprove,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "content", "brand"] }),
  });

  return (
    <div className="space-y-6">
      <motionHeader
        title="Brand Intelligence"
        action={
          <Button size="sm" onClick={() => seed.mutate()} disabled={seed.isPending}>
            Verified seed
          </Button>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ma'lumot bazasi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(entries.data?.entries ?? []).map((e) => (
            <div key={e.id} className="rounded-lg border p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">
                  [{e.category}] {e.title || e.key}
                </span>
                <span className="text-xs text-muted-foreground">{e.status}</span>
              </div>
              <p className="mt-2 line-clamp-3 whitespace-pre-wrap">{e.body}</p>
              {e.status !== "approved" && (
                <Button className="mt-2" size="sm" variant="outline" onClick={() => approve.mutate(e.id)}>
                  Tasdiqlash
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function motionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-heading text-2xl font-semibold">{title}</h1>
      {action}
    </div>
  );
}