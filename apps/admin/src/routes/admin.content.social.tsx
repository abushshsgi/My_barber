import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminSocialDrafts,
  postAdminSocialDraft,
  type ContentSocialDraft,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/content/social")({
  component: SocialStudioPage,
});

const PLATFORMS = [
  "instagram_post",
  "instagram_story",
  "instagram_reels",
  "telegram",
  "tiktok",
  "ad_campaign",
  "product_announcement",
  "educational",
] as const;

function SocialStudioPage() {
  const qc = useQueryClient();
  const drafts = useQuery({
    queryKey: ["admin", "content", "social"],
    queryFn: () => fetchAdminSocialDrafts(),
  });
  const create = useMutation({
    mutationFn: (platform: string) =>
      postAdminSocialDraft({ platform, locale: "uz", title: "", body: "" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "content", "social"] }),
  });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Social Studio</h1>
      <div className="flex flex-wrap gap-2">
        {PLATFORMS.map((p) => (
          <Button key={p} size="sm" variant="outline" disabled={create.isPending} onClick={() => create.mutate(p)}>
            + {p}
          </Button>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Qoralamalar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {drafts.isLoading && <p className="text-sm text-muted-foreground">Yuklanmoqda…</p>}
          {(drafts.data?.drafts ?? []).map((d: ContentSocialDraft) => (
            <div key={d.id} className="rounded-lg border p-3 text-sm">
              <div className="font-medium">{d.platform}</div>
              <div className="text-muted-foreground">{d.title || "(sarlavhasiz)"}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}