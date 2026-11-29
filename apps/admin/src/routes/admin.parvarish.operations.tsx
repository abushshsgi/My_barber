import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminHairAdvisorOperations } from "@/lib/admin-api";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/parvarish/operations")({
  component: HairAdvisorOperationsPage,
});

function HairAdvisorOperationsPage() {
  const ops = useQuery({
    queryKey: ["admin", "hair-advisor", "operations"],
    queryFn: fetchAdminHairAdvisorOperations,
  });

  if (ops.isLoading) return <CardSkeleton className="h-80" />;
  if (!ops.data) return <EmptyState title="Operatsiyalar yuklanmadi" />;

  const { failed_scans, recent_analyses, ai_explain_usage } = ops.data;
  const totalCost = ai_explain_usage.reduce((s, r) => s + (r.cost_usd || 0), 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-xl font-semibold">AI va tahlil operatsiyalari</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Faqat metadata — to&apos;liq foydalanuvchi tahlil matni ko&apos;rsatilmaydi.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="font-heading text-sm font-semibold">Muvaffaqiyatsiz skanlar</h2>
        {failed_scans.length === 0 ? (
          <p className="text-sm text-muted-foreground">Yozuv yo&apos;q.</p>
        ) : (
          <OpsTable
            headers={["Skan", "Xato", "Usul", "Vaqt"]}
            rows={failed_scans.map((r) => [
              String(r.scan_id),
              String(r.error_code || "—"),
              String(r.input_method || "—"),
              r.created_at ? new Date(String(r.created_at)).toLocaleString("uz-UZ") : "—",
            ])}
          />
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-heading text-sm font-semibold">So&apos;nggi tahlillar</h2>
        {recent_analyses.length === 0 ? (
          <p className="text-sm text-muted-foreground">Yozuv yo&apos;q.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Versiya</TableHead>
                  <TableHead>Faktlar</TableHead>
                  <TableHead>AI</TableHead>
                  <TableHead>Ishonch</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent_analyses.map((a) => (
                  <TableRow key={String(a.analysis_id)}>
                    <TableCell className="font-mono text-xs">{String(a.analysis_id)}</TableCell>
                    <TableCell className="text-xs">
                      {String(a.algorithm_version || "—")} / {String(a.prompt_version || "—")}
                    </TableCell>
                    <TableCell>
                      {a.has_verified_facts ? <Badge>faktlar</Badge> : null}
                      {a.has_generated_explanation ? (
                        <Badge variant="secondary" className="ml-1">
                          tushuntirish
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs">
                      {String(a.ai_provider || "—")} · {String(a.ai_status || "—")}
                    </TableCell>
                    <TableCell className="tabular-nums text-xs">{String(a.data_confidence ?? "—")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-heading text-sm font-semibold">AI explain ishlatilishi</h2>
        <p className="text-xs text-muted-foreground">
          Jami taxminiy xarajat (o&apos;lchangan): ${totalCost.toFixed(4)}
        </p>
        {ai_explain_usage.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chaqiruvlar yo&apos;q.</p>
        ) : (
          <OpsTable
            headers={["Model", "Holat", "ms", "USD", "Vaqt"]}
            rows={ai_explain_usage.map((u) => [
              u.model,
              u.status,
              String(u.latency_ms ?? "—"),
              u.cost_usd != null ? u.cost_usd.toFixed(4) : "—",
              u.created_at ? new Date(u.created_at).toLocaleString("uz-UZ") : "—",
            ])}
          />
        )}
      </section>
    </div>
  );
}

function OpsTable(props: { headers: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {props.headers.map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {props.rows.map((row, i) => (
            <TableRow key={i}>
              {row.map((cell, j) => (
                <TableCell key={j} className="text-xs">
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}