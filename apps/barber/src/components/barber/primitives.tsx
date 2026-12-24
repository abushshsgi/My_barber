import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

// =================== StatusPill ===================
export type BarberStatus =
  | "pending"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rejected"
  | "active"
  | "inactive";

const STATUS_MAP: Record<BarberStatus, { label: string; className: string }> = {
  pending: {
    label: "Kutilmoqda",
    className: "bg-warning/15 text-warning-foreground border-warning/35 dark:text-warning",
  },
  accepted: {
    label: "Tasdiqlangan",
    className: "bg-info/10 text-info border-info/25",
  },
  in_progress: { label: "Kresloda", className: "bg-foreground text-background border-foreground" },
  completed: {
    label: "Yakunlandi",
    className: "bg-success/10 text-success border-success/25",
  },
  cancelled: {
    label: "Bekor qilindi",
    className: "bg-destructive/10 text-destructive border-destructive/20",
  },
  rejected: {
    label: "Rad etildi",
    className: "bg-destructive/10 text-destructive border-destructive/20",
  },
  active: { label: "Faol", className: "bg-success/10 text-success border-success/25" },
  inactive: { label: "Faol emas", className: "bg-muted text-muted-foreground border-border" },
};

export function StatusPill({
  status,
  className,
  label,
  variant = "default",
}: {
  status: BarberStatus;
  className?: string;
  label?: string;
  variant?: "default" | "mono";
}) {
  const monoMap: Partial<Record<BarberStatus, { label: string; className: string }>> = {
    cancelled: { label: "Bekor qilindi", className: "bg-muted text-foreground/60 border-border" },
    rejected: { label: "Rad etildi", className: "bg-muted text-foreground/60 border-border" },
  };
  const v = variant === "mono" && monoMap[status] ? monoMap[status] : STATUS_MAP[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        v.className,
        className,
      )}
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current opacity-80" />
      {label ?? v.label}
    </span>
  );
}

// =================== EmptyBlock ===================
export function EmptyBlock({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 sm:p-12 text-center">
      {icon && (
        <div className="mx-auto mb-3 size-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground [&_svg]:size-5">
          {icon}
        </div>
      )}
      <div className="font-heading font-semibold text-foreground">{title}</div>
      {description && (
        <div className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">{description}</div>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// =================== PageHeader ===================
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-heading text-2xl sm:text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground mt-1 text-sm max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

// =================== StatCard ===================
export function StatCard({
  icon,
  label,
  value,
  hint,
  trend,
}: {
  icon?: ReactNode;
  label: string;
  value: string | number;
  hint?: string;
  trend?: { value: number; label?: string };
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-2 text-muted-foreground">
        <span className="text-xs font-medium truncate">{label}</span>
        {icon && <span className="shrink-0 [&_svg]:size-4">{icon}</span>}
      </div>
      <div className="mt-2 font-heading text-2xl font-semibold tracking-tight tabular-nums text-foreground">
        {value}
      </div>
      <div className="flex items-center gap-2 mt-1 min-h-4">
        {trend && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
              trend.value >= 0 ? "text-success" : "text-destructive",
            )}
          >
            {trend.value >= 0 ? (
              <ArrowUpRight className="size-3.5" aria-hidden />
            ) : (
              <ArrowDownRight className="size-3.5" aria-hidden />
            )}
            {Math.abs(trend.value)}%
          </span>
        )}
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
    </div>
  );
}

// =================== SectionCard ===================
export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-card shadow-card", className)}>
      {(title || actions) && (
        <div className="px-4 sm:px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="font-heading text-base font-semibold tracking-tight">{title}</h2>
            )}
            {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

/** Rasm bo‘lmasa — ism bosh harfi (tashqi mock URL ishlatilmaydi). */
export function UserAvatar({
  src,
  name,
  className,
}: {
  src: string;
  name: string;
  className?: string;
}) {
  const initial = (name || "?").trim().slice(0, 1).toUpperCase() || "?";
  const merged = cn("rounded-full object-cover shrink-0", className);
  if (src) {
    return <img src={src} alt="" className={merged} />;
  }
  return (
    <div
      className={cn(
        "rounded-full bg-muted flex items-center justify-center text-muted-foreground text-xs font-semibold shrink-0",
        className,
      )}
      aria-hidden
    >
      {initial}
    </div>
  );
}
