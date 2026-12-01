import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { fetchAiControlOverview } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/ai-control/monitoring")({
  component: AiControlMonitoringPage,
});

function AiControlMonitoringPage() {
  const q = useQuery({ queryKey: ["admin", "ai-control", "overview"], queryFn: fetchAiControlOverview });
  if (q.isLoading || !q.data) return <CardSkeleton className="h-48" />;
  const lat = q.data.monitoring.latency_ms;
  const err = q.data.errors.summary;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-border p-4 text-sm">
        <p className="font-medium">Latency</p>
        <p className="mt-2 text-muted-foreground">Median: {lat.median ?? "—"} ms · P95: {lat.p95 ?? "—"} ms</p>
      </div>
      <div className="rounded-2xl border border-border p-4 text-sm">
        <p className="font-medium">Errors (period)</p>
        <p className="mt-2 text-muted-foreground">
          Failed: {err.failed} / {err.total} · Success rate: {err.success_rate ?? err.success}%
        </p>
      </div>
    </div>
  );
}