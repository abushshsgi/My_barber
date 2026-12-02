import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { StatsRangeKey } from "@/lib/admin-analytics";
import { statsRangeToIsoParams } from "@/lib/admin-analytics";
import type { StatDateRange } from "@/lib/admin-api";
import { AdminSectionTabNav, type AdminSectionTab } from "@/components/admin/AdminSectionLayout";

export const STATISTICS_SECTION_TABS: AdminSectionTab[] = [
  { to: "/admin/statistics/live", label: "Real vaqt" },
  { to: "/admin/statistics/referral-tryon", label: "Do'stlar" },
  { to: "/admin/statistics", label: "Umumiy", exact: true },
  { to: "/admin/statistics/revenue", label: "Daromad" },
  { to: "/admin/statistics/barbers", label: "Sartaroshlar" },
  { to: "/admin/statistics/users", label: "Mijozlar" },
  { to: "/admin/statistics/visitors", label: "Tashrif buyuruvchilar" },
  { to: "/admin/statistics/subscriptions", label: "Obunalar" },
  { to: "/admin/statistics/customer-invites", label: "Chaqirishlar" },
  { to: "/admin/statistics/salons", label: "Salonlar" },
  { to: "/admin/statistics/bookings", label: "Bronlar" },
];

/** @deprecated use AdminSectionLayout tabs on /admin/statistics parent */
export function StatisticsSubNav() {
  return <AdminSectionTabNav tabs={STATISTICS_SECTION_TABS} />;
}

export function useStatsRange(initial: StatsRangeKey = "30d") {
  const [rangeKey, setRangeKey] = useState<StatsRangeKey>(initial);
  const range: StatDateRange = statsRangeToIsoParams(rangeKey);
  return { rangeKey, setRangeKey, range };
}

export function StatsRangePicker({
  value,
  onChange,
}: {
  value: StatsRangeKey;
  onChange: (v: StatsRangeKey) => void;
}) {
  return (
    <div className="inline-flex gap-1 rounded-lg bg-muted p-1">
      {(["7d", "30d", "90d"] as const).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm transition-colors",
            value === k
              ? "bg-background font-medium shadow-card text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {k === "7d" ? "7 kun" : k === "30d" ? "30 kun" : "90 kun"}
        </button>
      ))}
    </div>
  );
}

export function ExportButton({ onExport }: { onExport: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const handle = async () => {
    setBusy(true);
    try {
      await onExport();
      toast.success("Yuklab olindi");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Yuklab olishda xatolik");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={handle}
      disabled={busy}
      className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-card transition-colors hover:bg-muted disabled:opacity-60"
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
      Yuklab olish
    </button>
  );
}

export function StatsPageHeader({
  title,
  description,
  rangeKey,
  onRangeChange,
  onExport,
  children,
}: {
  title: string;
  description?: string;
  rangeKey?: StatsRangeKey;
  onRangeChange?: (v: StatsRangeKey) => void;
  onExport?: () => Promise<void>;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="text-muted-foreground mt-1 text-sm">{description}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {rangeKey && onRangeChange ? <StatsRangePicker value={rangeKey} onChange={onRangeChange} /> : null}
        {onExport ? <ExportButton onExport={onExport} /> : null}
      </div>
    </div>
  );
}
