import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CardSkeleton } from "@/components/admin/Skeletons";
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

  if (q.isLoading || !q.data) return <CardSkeleton className="h-48" />;
  const lat = q.data.monitoring.latency_ms;
  const err = q.data.errors.summary;

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border p-4 text-sm">
          <p className="font-medium">Latency</p>
          <p className="mt-2 text-muted-foreground">
            Median: {lat.median ?? "—"} ms · P95: {lat.p95 ?? "—"} ms
          </p>
        </div>
        <div className="rounded-2xl border border-border p-4 text-sm">
          <p className="font-medium">Errors (period)</p>
          <p className="mt-2 text-muted-foreground">
            Failed: {err.failed} / {err.total} · Success rate: {err.success_rate ?? err.success}%
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-4 space-y-3 max-w-lg">
        <div>
          <h2 className="font-medium text-foreground">Provider resolve (smoke)</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Pullik API chaqirmaydi — faqat model/prompt resolution ko&apos;rinadi.
          </p>
        </div>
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
    </div>
  );
}