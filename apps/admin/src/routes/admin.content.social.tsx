import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  fetchAdminContentAiProviderStatus,
  fetchAdminSocialDraft,
  fetchAdminSocialDrafts,
  patchAdminSocialDraft,
  postAdminSocialDraft,
  postAdminSocialDraftGenerate,
  type ContentSocialDraft,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
  const [selected, setSelected] = useState<string | null>(null);
  const aiStatus = useQuery({
    queryKey: ["admin", "content", "ai-status"],
    queryFn: fetchAdminContentAiProviderStatus,
  });
  const drafts = useQuery({
    queryKey: ["admin", "content", "social"],
    queryFn: () => fetchAdminSocialDrafts(),
  });
  const detail = useQuery({
    queryKey: ["admin", "content", "social", selected],
    queryFn: () => fetchAdminSocialDraft(selected!),
    enabled: Boolean(selected),
  });
  const create = useMutation({
    mutationFn: (platform: string) =>
      postAdminSocialDraft({ platform, locale: "uz", title: "", body: "" }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "content", "social"] });
      setSelected(res.id);
    },
  });
  const generate = useMutation({
    mutationFn: () => postAdminSocialDraftGenerate(selected!, { brief: detail.data?.body }),
    onSuccess: () => {
      toast.success(
        aiStatus.data?.state === "fixture"
          ? "Sintetik social AI job — matn draftga yozildi"
          : "AI job tugadi — draft yangilandi",
      );
      void qc.invalidateQueries({ queryKey: ["admin", "content", "social"] });
      void detail.refetch();
    },
    onError: () => toast.error("Generatsiya muvaffaqiyatsiz"),
  });
  const save = useMutation({
    mutationFn: (body: { title?: string; body?: string }) => patchAdminSocialDraft(selected!, body),
    onSuccess: () => {
      toast.success("Saqlandi");
      void detail.refetch();
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Social Studio</h1>
      <p className="text-sm text-muted-foreground">
        Platformaga xos matn — Content AI <code className="text-xs">ad_copy</code> job orqali (async worker + sync fallback).
        Holat: {aiStatus.data?.state ?? "…"}
      </p>
      <div className="flex flex-wrap gap-2">
        {PLATFORMS.map((p) => (
          <Button key={p} size="sm" variant="outline" disabled={create.isPending} onClick={() => create.mutate(p)}>
            + {p}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Qoralamalar</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {drafts.isLoading && <p className="text-sm text-muted-foreground">Yuklanmoqda…</p>}
            {(drafts.data?.drafts ?? []).map((d: ContentSocialDraft) => (
              <button
                type="button"
                key={d.id}
                className={`w-full rounded-lg border p-3 text-left text-sm ${selected === d.id ? "border-primary" : ""}`}
                onClick={() => setSelected(d.id)}
              >
                <div className="font-medium">{d.platform}</div>
                <div className="text-muted-foreground">{d.title || "(sarlavhasiz)"}</div>
              </button>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tahrir</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!selected ? (
              <p className="text-sm text-muted-foreground">Qoralama tanlang.</p>
            ) : detail.isLoading ? (
              <p className="text-sm text-muted-foreground">Yuklanmoqda…</p>
            ) : (
              <>
                <Input
                  defaultValue={detail.data?.title}
                  onBlur={(e) => save.mutate({ title: e.target.value })}
                  placeholder="Sarlavha"
                />
                <textarea
                  className="min-h-40 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  defaultValue={detail.data?.body}
                  onBlur={(e) => save.mutate({ body: e.target.value })}
                />
                <Button
                  disabled={generate.isPending || aiStatus.data?.state === "unavailable"}
                  onClick={() => generate.mutate()}
                >
                  AI generatsiya (job)
                </Button>
                {detail.data?.ai_job_status ? (
                  <p className="text-xs text-muted-foreground">Oxirgi job: {detail.data.ai_job_status}</p>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}