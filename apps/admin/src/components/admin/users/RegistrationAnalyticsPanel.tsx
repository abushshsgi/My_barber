import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { CalendarDays, Layers, UserPlus, Users } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import {
  fetchAdminRegistrationAnalytics,
  type AdminRegistrationAnalytics,
  type RegistrationMethod,
  type RegistrationRangeKey,
} from "@/lib/admin-api";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { cn } from "@/lib/utils";
import { REGISTRATION_META } from "./registration-meta";

const RANGE_OPTIONS: Array<{ key: RegistrationRangeKey; label: string }> = [
  { key: "today", label: "Bugun" },
  { key: "7d", label: "7 kun" },
  { key: "30d", label: "30 kun" },
  { key: "year", label: "Shu yil" },
  { key: "custom", label: "Maxsus" },
];

const METHOD_ORDER: RegistrationMethod[] = ["google", "telegram", "email", "unknown"];

const trendConfig = Object.fromEntries(
  METHOD_ORDER.map((m) => [
    m,
    { label: REGISTRATION_META[m].short, color: REGISTRATION_META[m].color },
  ]),
);

const nf = new Intl.NumberFormat("ru-RU");

export function RegistrationAnalyticsPanel({
  range,
  dateFrom,
  dateTo,
  onRangeChange,
  onMethodSelect,
  activeMethod,
}: {
  range: RegistrationRangeKey;
  dateFrom: string;
  dateTo: string;
  onRangeChange: (patch: { range: RegistrationRangeKey; from?: string; to?: string }) => void;
  onMethodSelect: (method: string) => void;
  activeMethod: string;
}) {
  const customReady = range !== "custom" || Boolean(dateFrom);
  const q = useQuery({
    queryKey: ["admin", "users", "registration-analytics", { range, dateFrom, dateTo }],
    queryFn: () => fetchAdminRegistrationAnalytics({ range, date_from: dateFrom, date_to: dateTo }),
    enabled: customReady,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const data = q.data;

  return (
    <section className="space-y-4" aria-label="Ro'yxatdan o'tish analitikasi">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground">
            Ro&apos;yxatdan o&apos;tish analitikasi
          </h2>
          <p className="text-xs text-muted-foreground">
            {data
              ? `${formatDay(data.range.dateFrom)} — ${formatDay(data.range.dateTo)}`
              : "Davrni tanlang"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5" role="tablist">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={range === opt.key}
                onClick={() => onRangeChange({ range: opt.key })}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  range === opt.key
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {range === "custom" ? (
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => onRangeChange({ range, from: e.target.value, to: dateTo })}
                className="h-8 w-36 bg-card text-xs"
                aria-label="Analitika boshlanish sanasi"
              />
              <span className="text-xs text-muted-foreground">—</span>
              <Input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => onRangeChange({ range, from: dateFrom, to: e.target.value })}
                className="h-8 w-36 bg-card text-xs"
                aria-label="Analitika tugash sanasi"
              />
            </div>
          ) : null}
        </div>
      </div>

      {!customReady ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 text-sm text-muted-foreground">
          Maxsus davr uchun boshlanish sanasini tanlang.
        </div>
      ) : q.isError ? (
        <div className="rounded-2xl border border-border bg-card px-5 py-6 text-sm">
          <p className="font-medium text-foreground">Analitikani yuklab bo&apos;lmadi</p>
          <p className="mt-1 text-muted-foreground">{(q.error as Error).message}</p>
          <button
            type="button"
            onClick={() => q.refetch()}
            className="mt-3 text-xs font-medium underline underline-offset-2"
          >
            Qayta urinish
          </button>
        </div>
      ) : !data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className={cn("space-y-4 transition-opacity", q.isFetching && "opacity-70")}>
          <PeriodStats data={data} />
          <MethodStats data={data} activeMethod={activeMethod} onMethodSelect={onMethodSelect} />
          <div className="grid gap-4 lg:grid-cols-5">
            <MethodDonut data={data} />
            <TrendChart data={data} />
          </div>
          <DataQualityNote data={data} />
        </div>
      )}
    </section>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: number;
  hint?: string;
  icon: typeof Users;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
        {label}
        <Icon className="size-4" />
      </div>
      <div className="mt-2 font-heading text-2xl font-semibold tabular-nums tracking-tight text-foreground">
        {nf.format(value)}
      </div>
      {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

function PeriodStats({ data }: { data: AdminRegistrationAnalytics }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Jami mijozlar"
        value={data.periods.allTime}
        hint="Barcha vaqt"
        icon={Users}
      />
      <StatCard label="Bugun" value={data.periods.today} hint="Yangi ro'yxatlar" icon={UserPlus} />
      <StatCard
        label="Shu hafta"
        value={data.periods.thisWeek}
        hint="Dushanbadan beri"
        icon={CalendarDays}
      />
      <StatCard
        label="Shu oy"
        value={data.periods.thisMonth}
        hint="Oy boshidan beri"
        icon={CalendarDays}
      />
    </div>
  );
}

function MethodStats({
  data,
  activeMethod,
  onMethodSelect,
}: {
  data: AdminRegistrationAnalytics;
  activeMethod: string;
  onMethodSelect: (method: string) => void;
}) {
  const byMethod = Object.fromEntries(data.methods.map((m) => [m.method, m]));
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-card lg:col-span-1">
        <div className="text-xs font-medium text-muted-foreground">Davrda ro&apos;yxat</div>
        <div className="mt-2 font-heading text-2xl font-semibold tabular-nums text-foreground">
          {nf.format(data.summary.total)}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">Tanlangan davr</div>
      </div>
      {METHOD_ORDER.map((m) => {
        const meta = REGISTRATION_META[m];
        const Icon = meta.icon;
        const row = byMethod[m] ?? { count: 0, percent: 0 };
        const active = activeMethod === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onMethodSelect(active ? "" : m)}
            aria-pressed={active}
            title="Jadvalni shu usul bo'yicha filtrlash"
            className={cn(
              "rounded-2xl border bg-card p-4 text-left shadow-card transition-colors",
              active ? "border-foreground" : "border-border hover:border-foreground/40",
            )}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
              {meta.label}
              <Icon className="size-4" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-heading text-2xl font-semibold tabular-nums text-foreground">
                {nf.format(row.count)}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">{row.percent}%</span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-foreground"
                style={{
                  width: `${Math.min(100, row.percent)}%`,
                  opacity: m === "unknown" ? 0.3 : 1,
                }}
              />
            </div>
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => onMethodSelect(activeMethod === "multiple" ? "" : "multiple")}
        aria-pressed={activeMethod === "multiple"}
        title="Bir nechta kirish usuli bog'langan mijozlar"
        className={cn(
          "rounded-2xl border bg-card p-4 text-left shadow-card transition-colors",
          activeMethod === "multiple"
            ? "border-foreground"
            : "border-border hover:border-foreground/40",
        )}
      >
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
          Bir nechta usul
          <Layers className="size-4" />
        </div>
        <div className="mt-2 font-heading text-2xl font-semibold tabular-nums text-foreground">
          {nf.format(data.summary.multiple)}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">2+ kirish usuli</div>
      </button>
    </div>
  );
}

function MethodDonut({ data }: { data: AdminRegistrationAnalytics }) {
  const rows = data.methods.filter((m) => m.count > 0);
  const leader = [...data.methods]
    .filter((m) => m.method !== "unknown")
    .sort((a, b) => b.count - a.count)[0];
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card lg:col-span-2">
      <h3 className="text-sm font-medium text-foreground">Ro&apos;yxat usullari ulushi</h3>
      <p className="text-xs text-muted-foreground">
        {leader && leader.count > 0
          ? `Eng ommabop: ${REGISTRATION_META[leader.method].label}`
          : "Tanlangan davrda ro'yxat yo'q"}
      </p>
      {rows.length === 0 ? (
        <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
          Ma&apos;lumot yo&apos;q
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-4">
          <ChartContainer config={trendConfig} className="aspect-square h-[180px] shrink-0">
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="method" />} />
              <Pie
                data={rows}
                dataKey="count"
                nameKey="method"
                innerRadius={52}
                outerRadius={80}
                strokeWidth={2}
                stroke="hsl(var(--card))"
              >
                {rows.map((r) => (
                  <Cell key={r.method} fill={REGISTRATION_META[r.method].color} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
          <ul className="min-w-0 flex-1 space-y-2 text-sm">
            {data.methods.map((m) => (
              <li key={m.method} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ background: REGISTRATION_META[m.method].color }}
                  />
                  <span className="truncate text-foreground">
                    {REGISTRATION_META[m.method].short}
                  </span>
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {nf.format(m.count)} · {m.percent}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TrendChart({ data }: { data: AdminRegistrationAnalytics }) {
  const monthly = data.range.granularity === "month";
  const items = data.trend.map((t) => ({
    ...t,
    label: format(parseISO(t.date), monthly ? "MMM yyyy" : "dd MMM"),
  }));
  const hasData = items.some((i) => i.total > 0);
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card lg:col-span-3">
      <h3 className="text-sm font-medium text-foreground">Ro&apos;yxatlar dinamikasi</h3>
      <p className="text-xs text-muted-foreground">
        {monthly ? "Oylar bo'yicha" : "Kunlar bo'yicha"}, usullar kesimida
      </p>
      {!hasData ? (
        <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
          Tanlangan davrda yangi ro&apos;yxat yo&apos;q
        </div>
      ) : (
        <ChartContainer config={trendConfig} className="mt-3 aspect-auto h-[200px] w-full">
          <AreaChart data={items} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="4 4" className="stroke-border/60" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={24}
              className="text-[10px]"
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={40}
              className="text-[10px]"
            />
            <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
            {METHOD_ORDER.map((m) => (
              <Area
                key={m}
                dataKey={m}
                type="monotone"
                stackId="reg"
                stroke={`var(--color-${m})`}
                fill={`var(--color-${m})`}
                fillOpacity={0.35}
                strokeWidth={1.5}
              />
            ))}
          </AreaChart>
        </ChartContainer>
      )}
    </div>
  );
}

function DataQualityNote({ data }: { data: AdminRegistrationAnalytics }) {
  const { recorded, inferred, unknown, total } = data.summary;
  if (total === 0 || recorded === total) return null;
  return (
    <p className="rounded-xl border border-border bg-background px-4 py-3 text-xs leading-relaxed text-muted-foreground">
      <span className="font-medium text-foreground">Ma&apos;lumot manbasi:</span>{" "}
      {nf.format(recorded)} ta yozuv ro&apos;yxat paytida qayd etilgan, {nf.format(inferred)} tasi
      eski akkauntlar uchun mavjud identifikatorlardan taxminiy aniqlangan (jadvalda * bilan
      belgilangan), {nf.format(unknown)} tasini aniqlab bo&apos;lmaydi (bir nechta identifikator
      yoki tarixiy ma&apos;lumot yo&apos;q). Telegram — telefon raqami + OTP orqali kirish.
    </p>
  );
}

function formatDay(iso: string) {
  if (!iso) return "";
  try {
    return format(parseISO(iso), "dd MMM yyyy");
  } catch {
    return iso;
  }
}
