import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchAiControlPrompts, postAiControlPromptCreate } from "@/lib/admin-api";
import { AI_FEATURES } from "@/lib/ai-control-constants";

export const Route = createFileRoute("/admin/ai-control/prompts")({
  component: AiControlPromptsPage,
});

function AiControlPromptsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "ai-control", "prompts"], queryFn: fetchAiControlPrompts });
  const [featureKey, setFeatureKey] = useState("tryon");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const create = useMutation({
    mutationFn: () =>
      postAiControlPromptCreate({
        feature_key: featureKey,
        slug: slug.trim(),
        title: title.trim() || slug.trim(),
        body,
      }),
    onSuccess: () => {
      toast.success("Prompt template yaratildi");
      setSlug("");
      setTitle("");
      setBody("");
      void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "prompts"] });
    },
    onError: () => toast.error("Yaratish muvaffaqiyatsiz"),
  });
  if (q.isLoading || !q.data) return <CardSkeleton className="h-48" />;
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border p-4 space-y-3">
        <h2 className="text-sm font-semibold">Yangi prompt / versiya</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-muted-foreground">
            Feature
            <select
              className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
              value={featureKey}
              onChange={(e) => setFeatureKey(e.target.value)}
            >
              {AI_FEATURES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            Slug
            <Input className="mt-1" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="tryon-main" />
          </label>
        </div>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sarlavha" />
        <textarea
          className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Prompt matni (ixtiyoriy — bo'sh qoldirilsa built-in ishlatiladi)"
        />
        <Button size="sm" disabled={!slug.trim() || create.isPending} onClick={() => create.mutate()}>
          Saqlash
        </Button>
      </div>
      <ul className="space-y-2 text-sm">
        {q.data.map((row) => (
          <li key={row.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
            <div>
              <p className="font-medium">
                {row.feature_key} / {row.slug}
              </p>
              <p className="text-xs text-muted-foreground">
                v#{row.active_version_id ?? "—"} · {row.versions_count} versions · A/B {row.ab_enabled ? "on" : "off"}
              </p>
            </div>
            <Link
              to="/admin/ai-control/prompts/$templateId"
              params={{ templateId: String(row.id) }}
              className="text-primary text-xs"
            >
              Versions
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}