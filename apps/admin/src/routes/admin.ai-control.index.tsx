import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { fetchAiControlOverview } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/ai-control/")({
  component: AiControlOverviewPage,
});

function AiControlOverviewPage() {
  const q = useQuery({ queryKey: ["admin", "ai-control", "overview"], queryFn: fetchAiControlOverview });
  if (q.isLoading || !q.data) return <CardSkeleton className="h-48" />;
  const mon = q.data.monitoring.totals;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatCard title="Requests" value={String(mon.requests)} />
      <StatCard title="Success rate" value={`${mon.success_rate}%`} />
      <StatCard title="Cost (USD)" value={mon.cost_usd} />
      <div className="md:col-span-3 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
        Failure rate: {mon.failure_rate}% · Features: {q.data.features.join(", ")}
      </div>
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}