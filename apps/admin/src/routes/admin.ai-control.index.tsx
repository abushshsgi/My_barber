import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { AlertTriangle, Cpu, DollarSign, Gauge, Layers } from "lucide-react";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { KPICard } from "@/components/admin/KPICard";
import { Badge } from "@/components/ui/badge";
import { fetchAiControlOverview } from "@/lib/admin-api";
import { AiProviderStatusPanel } from "@/components/admin/AiProviderStatus";

export const Route = createFileRoute("/admin/ai-control/")({
  component: AiControlOverviewPage,
});

function AiControlOverviewPage() {
  const end = format(new Date(), "yyyy-MM-dd");
  const start = format(subDays(new Date(), 7), "yyyy-MM-dd");

  const q = useQuery({
    queryKey: ["admin", "ai-control", "overview", start, end],
    queryFn: () => fetchAiControlOverview({ start, end }),
    refetchInterval: 30_000,
  });

  if (q.isLoading) return <CardSkeleton className="h-56" />;
  if (q.isError || !q.data) {
    return (
      <EmptyState
        title="AI Control ma'lumotlari yuklanmadi"
        description={q.error instanceof Error ? q.error.message : "API ulanishini tekshiring."}
      />
    );
  }

  const { monitoring, budget, errors } = q.data;
  const mon = monitoring.totals;
  const bud = budget.period;
  const periodLabel = monitoring.period
    ? `${monitoring.period.start.slice(0, 10)} → ${monitoring.period.end.slice(0, 10)}`
    : "Oxirgi 7 kun";

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">Davr: {periodLabel} (audit log va usage jadvalidan)</p>

      <AiProviderStatusPanel data={q.data} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="So'rovlar" value={mon.requests.toLocaleString()} icon={Layers} />
        <KPICard label="Muvaffaqiyat" value={`${mon.success_rate}%`} icon={Gauge} hint={`Xato: ${mon.failure_rate}%`} />
        <KPICard label="Xarajat (USD)" value={`$${mon.cost_usd}`} icon={DollarSign} />
        <KPICard
          label="Kunlik byudjet"
          value={bud.blocked ? "To'xtatilgan" : `${bud.percent_used}%`}
          icon={AlertTriangle}
          hint={
            budget.settings.daily_budget_usd !== "0"
              ? `$${bud.spent_usd} / $${budget.settings.daily_budget_usd}`
              : "Byudjet cheklovi o'rnatilmagan"
          }
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <motionless className="rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-medium text-foreground">Latency</p>
          <p className="mt-2 text-muted-foreground">
            Median: {monitoring.latency_ms.median ?? "—"} ms · P95: {monitoring.latency_ms.p95 ?? "—"} ms
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Muvaffaqiyatsiz: {errors.summary.failed} / {errors.summary.total}
          </p>
        </motionless>
        <motionless className="rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-medium text-foreground flex items-center gap-2">
            <Cpu className="size-4" />
            Provider bo&apos;yicha
          </p>
          {!monitoring.by_provider?.length ? (
            <p className="mt-2 text-muted-foreground">Shu davrda usage yozuvi yo&apos;q.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-muted-foreground">
              {monitoring.by_provider.map((row) => (
                <li key={row.provider} className="flex justify-between gap-2">
                  <span>{row.provider || "unknown"}</span>
                  <span className="tabular-nums">{row.total}</span>
                </li>
              ))}
            </ul>
          )}
        </motionless>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          to="/admin/ai-control/logs"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          Audit log →
        </Link>
        <Link
          to="/admin/ai-control/budgets"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          Feature byudjetlari →
        </Link>
        <Link
          to="/admin/ai-control/monitoring"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          Monitoring &amp; smoke →
        </Link>
      </div>

      <div className="rounded-2xl border border-border bg-muted/30 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Feature kalitlari</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {q.data.features.map((f) => (
            <Badge key={f} variant="secondary" className="font-mono text-[10px]">
              {f}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}