import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  fetchAdminContentAiProviderStatus,
  fetchAdminCreativeHistory,
  fetchAdminCreativeModels,
  postAdminCreativeEstimate,
  postAdminCreativeGenerate,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
export const Route = createFileRoute("/admin/content/creative")({
  component: CreativeStudioPage,
});

function CreativeStudioPage() {
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState("");
  const [purpose, setPurpose] = useState("article_cover");
  const [aspect, setAspect] = useState("16:9");
  const [confirmed, setConfirmed] = useState(false);
  const models = useQuery({ queryKey: ["admin", "creative", "models"], queryFn: fetchAdminCreativeModels });
  const history = useQuery({ queryKey: ["admin", "creative", "history"], queryFn: fetchAdminCreativeHistory });
  const aiStatus = useQuery({ queryKey: ["admin", "content", "ai-status"], queryFn: fetchAdminContentAiProviderStatus });
  const estimate = useMutation({
    mutationFn: () => postAdminCreativeEstimate({ purpose, aspect_ratio: aspect }),
  });
  const generate = useMutation({
    mutationFn: () =>
      postAdminCreativeGenerate({
        purpose,
        prompt,
        aspect_ratio: aspect,
        confirmed,
      }),
    onSuccess: () => {
      toast.success("Creative job yaratildi");
      void qc.invalidateQueries({ queryKey: ["admin", "creative", "history"] });
    },
    onError: () => toast.error("Generatsiya muvaffaqiyatsiz — RUNWARE_API_KEY va tasdiq kerak"),
  });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Creative Studio</h1>
      <p className="text-sm text-muted-foreground">
        Runware grafika — narxni ko&apos;ring, keyin tasdiqlang ({aiStatus.data?.state ?? "…"}).
      </p>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Generatsiya</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Prompt" />
          <div className="flex flex-wrap gap-2">
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-sm"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            >
              <option value="article_cover">article_cover</option>
              <option value="social_graphic">social_graphic</option>
              <option value="ad_creative">ad_creative</option>
            </select>
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-sm"
              value={aspect}
              onChange={(e) => setAspect(e.target.value)}
            >
              {(models.data?.aspect_ratios ?? ["16:9"]).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <Button size="sm" variant="outline" onClick={() => estimate.mutate()}>
            Narxni hisoblash
          </Button>
          {estimate.data ? (
            <p className="text-xs text-muted-foreground">Taxmin: ${estimate.data.estimated_cost_usd}</p>
          ) : null}
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            Xarajatni tasdiqlayman (pullik Runware)
          </label>
          <Button disabled={!prompt || !confirmed || generate.isPending} onClick={() => generate.mutate()}>
            Generatsiya
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Modellar</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-sm">
          {(models.data?.models ?? []).map((m) => (
            <span key={m.model_id} className="rounded border px-2 py-1">
              {m.model_id}
            </span>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tarix</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {(history.data?.jobs ?? []).length
            ? (history.data?.jobs as { id: string; purpose: string; status: string; result_media_path?: string }[]).map(
                (j) => (
                  <div key={j.id}>
                    {j.purpose} — {j.status}
                    {j.result_media_path ? ` · ${j.result_media_path}` : ""}
                  </div>
                ),
              )
            : "Hali generatsiya yo'q."}
        </CardContent>
      </Card>
    </div>
  );
}