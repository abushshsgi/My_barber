import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { fetchAiControlLogs } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/ai-control/logs")({
  component: AiControlLogsPage,
});

function AiControlLogsPage() {
  const q = useQuery({ queryKey: ["admin", "ai-control", "logs"], queryFn: () => fetchAiControlLogs({ limit: 80 }) });
  if (q.isLoading) return <CardSkeleton className="h-64" />;
  if (q.isError) {
    return (
      <p className="text-sm text-destructive">
        {q.error instanceof Error ? q.error.message : "Audit log yuklanmadi — URL slash tekshirildi."}
      </p>
    );
  }
  if (!q.data?.length) {
    return <p className="text-sm text-muted-foreground">Shu davrda audit yozuvi yo&apos;q.</p>;
  }
  return (
    <motionless className="max-h-[70vh] overflow-auto rounded-xl border border-border">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-muted">
          <tr>
            <th className="p-2 text-left">Time</th>
            <th>Feature</th>
            <th>Status</th>
            <th>Model</th>
            <th>Latency</th>
            <th>Request (redacted)</th>
          </tr>
        </thead>
        <tbody>
          {q.data.map((row) => (
            <tr key={row.id} className="border-t border-border/50">
              <td className="p-2 whitespace-nowrap">{row.created_at}</td>
              <td>{row.feature_key}</td>
              <td>{row.status}</td>
              <td className="font-mono">{row.model_id}</td>
              <td>{row.latency_ms}ms</td>
              <td className="max-w-xs truncate">{row.request_summary}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </motionless>
  );
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}