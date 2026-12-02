import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { KPICard } from "@/components/admin/KPICard";
import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { clearMorphAiQueue, fetchMorphAiQueue } from "@/lib/admin-api";
import { MorphAiSeeAllLink } from "@/components/admin/MorphAiSeeAllLink";
import { MorphQueueJobActions } from "@/components/admin/MorphQueueJobActions";

export const Route = createFileRoute("/admin/morph-ai/queue")({
  component: MorphQueuePage,
});

function MorphQueuePage() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin", "morph-ai", "queue"],
    queryFn: fetchMorphAiQueue,
    refetchInterval: 5000,
  });
  const clear = useMutation({
    mutationFn: clearMorphAiQueue,
    onSuccess: (r) => {
      toast.success(`${r.cleared} ta job tozalandi`);
      void qc.invalidateQueries({ queryKey: ["admin", "morph-ai", "queue"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const d = q.data;

  return (
    <div className="space-y-6">
      <AdminSectionCard
        title="Try-on navbat"
        description="Redis chuqurligi, processing namuna, job bekor/qayta va stuck tozalash."
        action={
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={!d?.enabled || clear.isPending}
            onClick={() => {
              if (confirm("Navbatdagi barcha joblarni o'chirish?")) clear.mutate();
            }}
          >
            Navbatni tozalash
          </Button>
        }
      >
        <AdminQueryBoundary
          isLoading={q.isLoading}
          isError={q.isError}
          error={q.error}
          onRetry={() => void q.refetch()}
        >
          {d ? (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <KPICard label="Holat" value={d.enabled ? "Yoqilgan" : "O'chirilgan"} />
                <KPICard label="Chuqurlik" value={String(d.depth)} hint={`Max ${d.max_depth}`} />
                <KPICard label="Processing" value={String(d.processing_sample.length)} />
              </div>

              <div className="mt-6">
                <h3 className="font-heading text-sm font-semibold">Navbatdagi joblar (10 ta)</h3>
                {d.queued_sample.length === 0 ? (
                  <EmptyState className="mt-4" title="Navbat bo'sh" />
                ) : (
                  <div className="mt-4 overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Job</TableHead>
                          <TableHead>User</TableHead>
                          <TableHead>Uslub</TableHead>
                          <TableHead>Holat</TableHead>
                          <TableHead className="text-right">Amal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {d.queued_sample.slice(0, 10).map((j) => (
                          <TableRow key={j.job_id}>
                            <TableCell className="font-mono text-xs">{j.job_id.slice(0, 10)}…</TableCell>
                            <TableCell>{j.user_id ?? "—"}</TableCell>
                            <TableCell>{j.style_title || "—"}</TableCell>
                            <TableCell>
                              <Badge variant="secondary">{j.status}</Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <MorphQueueJobActions jobId={j.job_id} status={j.status} compact />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <MorphAiSeeAllLink kind="queue" />
                  </div>
                )}
              </div>

              {d.processing_sample.length > 0 ? (
                <div className="mt-6">
                  <h3 className="font-heading text-sm font-semibold">Ishlanmoqda (namuna)</h3>
                  <div className="mt-4 overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Job</TableHead>
                          <TableHead>User</TableHead>
                          <TableHead>Uslub</TableHead>
                          <TableHead>Holat</TableHead>
                          <TableHead className="text-right">Amal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {d.processing_sample.map((j) => (
                          <TableRow key={j.job_id}>
                            <TableCell className="font-mono text-xs">{j.job_id.slice(0, 10)}…</TableCell>
                            <TableCell>{j.user_id ?? "—"}</TableCell>
                            <TableCell>{j.style_title || "—"}</TableCell>
                            <TableCell>
                              <Badge variant="secondary">{j.status ?? "processing"}</Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <MorphQueueJobActions
                                jobId={j.job_id}
                                status={j.status ?? "processing"}
                                compact
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </AdminQueryBoundary>
      </AdminSectionCard>
    </div>
  );
}
