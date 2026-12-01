import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentAiJobsHealth } from "@/lib/admin-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/content/ai-jobs")({
  component: AiJobsPage,
});

function AiJobsPage() {
  const health = useQuery({
    queryKey: ["admin", "content", "ai-jobs-health"],
    queryFn: fetchAdminContentAiJobsHealth,
    refetchInterval: 10000,
  });

  const h = health.data ?? {};
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">AI Jobs</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Navbat va worker</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <Metric label="Redis" value={String(h.redis ?? h.enabled)} />
          <Metric label="Queue depth" value={String(h.depth ?? 0)} />
          <Metric label="Workers" value={String(h.workers ?? 0)} />
          <Metric label="Queued (DB)" value={String(h.queued_db ?? 0)} />
          <Metric label="Running (DB)" value={String(h.running_db ?? 0)} />
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}