import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  fetchAdminContentAiJobsHealth,
  fetchAdminContentAiJobsRecent,
  postAdminContentAiJobCancel,
  postAdminContentAiJobRetry,
  type AdminContentAiJob,
} from "@/lib/admin-api";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/content/ai-jobs")({
  component: AiJobsPage,
});

const STATUS_FILTERS = [
  { key: "", label: "Hammasi" },
  { key: "queued", label: "Navbatda" },
  { key: "running", label: "Ishlayapti" },
  { key: "failed", label: "Xato" },
  { key: "completed", label: "Tugagan" },
  { key: "cancelled", label: "Bekor" },
] as const;

function AiJobsPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");

  const health = useQuery({
    queryKey: ["admin", "content", "ai-jobs-health"],
    queryFn: fetchAdminContentAiJobsHealth,
    refetchInterval: 12_000,
  });

  const jobs = useQuery({
    queryKey: ["admin", "content", "ai-jobs-recent", status],
    queryFn: () => fetchAdminContentAiJobsRecent({ limit: 60, status: status || undefined }),
    refetchInterval: 8_000,
  });

  const cancel = useMutation({
    mutationFn: postAdminContentAiJobCancel,
    onSuccess: () => {
      toast.success("Job bekor qilindi");
      void qc.invalidateQueries({ queryKey: ["admin", "content", "ai-jobs-recent"] });
      void qc.invalidateQueries({ queryKey: ["admin", "content", "ai-jobs-health"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Bekor qilib bo'lmadi"),
  });

  const retry = useMutation({
    mutationFn: postAdminContentAiJobRetry,
    onSuccess: () => {
      toast.success("Job qayta navbatga qo'yildi");
      void qc.invalidateQueries({ queryKey: ["admin", "content", "ai-jobs-recent"] });
      void qc.invalidateQueries({ queryKey: ["admin", "content", "ai-jobs-health"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Qayta ishga tushirib bo'lmadi"),
  });

  const h = health.data ?? {};
  const list = jobs.data ?? [];

  return (
    <div className="space-y-6">
      <AdminSectionCard title="Navbat va worker" description="Redis + DB holati (haqiqiy queue_health).">
        <AdminQueryBoundary
          isLoading={health.isLoading}
          isError={health.isError}
          error={health.error}
          onRetry={() => void health.refetch()}
        >
          <motionless className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Metric label="Redis" value={formatHealthValue(h.redis ?? h.enabled)} />
            <Metric label="Queue depth" value={String(h.depth ?? 0)} />
            <Metric label="Workers" value={String(h.workers ?? 0)} />
            <Metric label="Queued (DB)" value={String(h.queued_db ?? 0)} />
            <Metric label="Running (DB)" value={String(h.running_db ?? 0)} />
            <Metric label="Mock only" value={String(h.content_ai_mock_only ?? "—")} />
          </motionless>
        </AdminQueryBoundary>
      </AdminSectionCard>

      <AdminSectionCard
        title="So'nggi AI joblar"
        description="Bekor qilish — faqat navbatda; qayta ishga tushirish — failed/cancelled."
        action={
          <Button
            size="sm"
            variant="outline"
            disabled={jobs.isFetching}
            onClick={() => void jobs.refetch()}
          >
            <RefreshCw className={jobs.isFetching ? "size-4 animate-spin mr-1" : "size-4 mr-1"} />
            Yangilash
          </Button>
        }
      >
        <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-border bg-muted/50 p-1">
          {STATUS_FILTERS.map((tab) => (
            <button
              key={tab.key || "all"}
              type="button"
              onClick={() => setStatus(tab.key)}
              className={
                status === tab.key
                  ? "rounded-lg bg-background px-3 py-1.5 text-sm font-medium shadow-sm"
                  : "rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <AdminQueryBoundary
          isLoading={jobs.isLoading}
          isError={jobs.isError}
          error={jobs.error}
          isEmpty={!jobs.isLoading && list.length === 0}
          emptyTitle="Job yo'q"
          emptyDescription="Tanlangan filter bo'yicha yozuv topilmadi."
          onRetry={() => void jobs.refetch()}
        >
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vaqt</TableHead>
                  <TableHead>Operation</TableHead>
                  <TableHead>Holat</TableHead>
                  <TableHead>Maqola</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead className="text-right">Amal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((job) => (
                  <JobRow
                    key={job.id}
                    job={job}
                    busy={cancel.isPending || retry.isPending}
                    onCancel={() => cancel.mutate(job.id)}
                    onRetry={() => retry.mutate(job.id)}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        </AdminQueryBoundary>
      </AdminSectionCard>
    </div>
  );
}

function JobRow({
  job,
  busy,
  onCancel,
  onRetry,
}: {
  job: AdminContentAiJob;
  busy: boolean;
  onCancel: () => void;
  onRetry: () => void;
}) {
  const canCancel = job.status === "queued";
  const canRetry = job.status === "failed" || job.status === "cancelled";
  const articleLink =
    job.article_id != null ? (
      <Link
        to="/admin/content/articles/$articleId"
        params={{ articleId: job.article_id }}
        className="text-primary hover:underline text-xs font-mono"
      >
        {job.article_slug ?? job.article_id.slice(0, 8)}…
        {job.article_locale ? ` (${job.article_locale})` : null}
      </Link>
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
        {job.created_at
          ? formatDistanceToNow(new Date(job.created_at), { addSuffix: true })
          : "—"}
      </TableCell>
      <TableCell className="text-sm">{job.operation}</TableCell>
      <TableCell>
        <StatusBadge status={job.status} />
        {job.is_synthetic ? (
          <Badge variant="outline" className="ml-1 text-[10px]">
            fixture
          </Badge>
        ) : null}
        {job.error_message ? (
          <p className="mt-1 max-w-xs truncate text-xs text-destructive" title={job.error_message}>
            {job.error_message}
          </p>
        ) : null}
      </TableCell>
      <TableCell>{articleLink}</TableCell>
      <TableCell className="font-mono text-xs">{job.model_name || job.provider || "—"}</TableCell>
      <TableCell className="text-right">
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button size="sm" variant="outline" disabled={!canRetry || busy} onClick={onRetry}>
            Qayta urinish
          </Button>
          <Button size="sm" variant="outline" disabled={!canCancel || busy} onClick={onCancel}>
            Bekor qilish
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium tabular-nums">{value}</div>
    </div>
  );
}

function formatHealthValue(v: unknown): string {
  if (v === true) return "Ulangan";
  if (v === false) return "Uzilgan";
  return String(v ?? "—");
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}