import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAiControlLogs } from "@/lib/admin-api";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminDataTable, AdminSectionCard } from "@/components/admin/AdminPageShell";
import { StatusBadge } from "@/components/admin/StatusBadge";

export const Route = createFileRoute("/admin/ai-control/logs")({
  component: AiControlLogsPage,
});

function AiControlLogsPage() {
  const q = useQuery({
    queryKey: ["admin", "ai-control", "logs"],
    queryFn: () => fetchAiControlLogs({ limit: 80 }),
    refetchInterval: 20_000,
  });
  const rows = q.data ?? [];

  return (
    <AdminSectionCard title="Audit log" description="So'nggi AI chaqiruqlar (xavfsiz redacted summary).">
      <AdminQueryBoundary
        isLoading={q.isLoading}
        isError={q.isError}
        error={q.error}
        isEmpty={!q.isLoading && rows.length === 0}
        emptyTitle="Audit yozuvi yo'q"
        onRetry={() => void q.refetch()}
      >
        <AdminDataTable stickyHeader>
          <thead className="sticky top-0 z-10 bg-muted text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="p-2 text-left font-medium">Vaqt</th>
              <th className="p-2 text-left font-medium">Feature</th>
              <th className="p-2 text-left font-medium">Holat</th>
              <th className="p-2 text-left font-medium">Model</th>
              <th className="p-2 text-left font-medium">Latency</th>
              <th className="p-2 text-left font-medium">So'rov</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-border/50 hover:bg-muted/30">
                <td className="p-2 whitespace-nowrap text-xs">{row.created_at}</td>
                <td className="p-2 text-sm">{row.feature_key}</td>
                <td className="p-2">
                  <StatusBadge status={row.status} />
                </td>
                <td className="p-2 font-mono text-xs">{row.model_id}</td>
                <td className="p-2 text-xs tabular-nums">{row.latency_ms} ms</td>
                <td className="p-2 max-w-xs truncate text-xs text-muted-foreground">
                  {row.request_summary}
                </td>
              </tr>
            ))}
          </tbody>
        </AdminDataTable>
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}