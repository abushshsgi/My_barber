import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchAiControlOverview, fetchAiControlResolveSmoke } from "@/lib/admin-api";
import { useState } from "react";

export const Route = createFileRoute("/admin/ai-control/monitoring")({
  component: AiControlMonitoringPage,
});

function AiControlMonitoringPage() {
  const [feature, setFeature] = useState("tryon");

  const q = useQuery({
    queryKey: ["admin", "ai-control", "overview", "monitoring"],
    queryFn: fetchAiControlOverview,
  });

  const smoke = useMutation({
    mutationFn: () => fetchAiControlResolveSmoke(feature),
    onSuccess: (data) => {
      toast.success(
        `Model: ${data.resolved_model?.model_id ?? "—"} (${data.resolved_model?.provider ?? "—"})`,
      );
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Smoke xato"),
  });

  const d = q.data;
  const lat = d?.monitoring.latency_ms;
  const err = d?.errors.summary;

  return (
    <AdminQueryBoundary
      isLoading={q.isLoading}
      isError={q.isError}
      error={q.error}
      onRetry={() => void q.refetch()}
    >
      {d ? (
    <div className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border p-4 text-sm">
          <p className="font-medium">Latency</p>
          <p className="mt-2 text-muted-foreground">
            Median: {lat?.median ?? "—"} ms · P95: {lat?.p95 ?? "—"} ms
          </p>
        </div>
        <div className="rounded-2xl border border-border p-4 text-sm">
          <p className="font-medium">Errors (period)</p>
          <p className="mt-2 text-muted-foreground">
            Failed: {err.failed} / {err.total} · Success rate: {err.success_rate ?? err.success}%
          </p>
        </div>
      </div>

      <AdminSectionCard title="Provider resolve (smoke)" description="Pullik API chaqirmaydi — faqat model/prompt resolution.">
      <section className="space-y-3 max-w-lg">
        <div className="grid gap-2">
          <Label htmlFor="smoke-feature">feature_key</Label>
          <Input id="smoke-feature" value={feature} onChange={(e) => setFeature(e.target.value)} />
        </div>
        <Button type="button" disabled={smoke.isPending} onClick={() => smoke.mutate()}>
          Smoke test
        </Button>
        {smoke.data ? (
          <pre className="max-h-40 overflow-auto rounded-lg bg-muted p-3 text-xs font-mono">
            {JSON.stringify(smoke.data, null, 2)}
          </pre>
        ) : null}
      </section>
      </AdminSectionCard>
    </div>
      ) : null}
    </AdminQueryBoundary>
  );
}