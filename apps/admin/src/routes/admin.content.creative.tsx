import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  fetchAdminContentAiProviderStatus,
  fetchAdminCreativeHistory,
  fetchAdminCreativeModels,
} from "@/lib/admin-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/content/creative")({
  component: CreativeStudioPage,
});

function CreativeStudioPage() {
  const models = useQuery({ queryKey: ["admin", "creative", "models"], queryFn: fetchAdminCreativeModels });
  const history = useQuery({ queryKey: ["admin", "creative", "history"], queryFn: fetchAdminCreativeHistory });
  const aiStatus = useQuery({ queryKey: ["admin", "content", "ai-status"], queryFn: fetchAdminContentAiProviderStatus });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Creative Studio</h1>
      <p className="text-sm text-muted-foreground">
        Runware orqali grafika — generatsiya uchun tasdiq va RUNWARE_API_KEY kerak ({aiStatus.data?.state ?? "…"}).
      </p>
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
          {(models.data?.aspect_ratios ?? []).map((r) => (
            <span key={r} className="rounded bg-muted px-2 py-1 text-xs">
              {r}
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
            ? (history.data?.jobs as { id: string; purpose: string; status: string }[]).map((j) => (
                <div key={j.id}>
                  {j.purpose} — {j.status}
                </div>
              ))
            : "Hali generatsiya yo'q."}
        </CardContent>
      </Card>
    </div>
  );
}