import { cn } from "@/lib/utils";

export type StatusVariant =
  | "pending"
  | "confirmed"
  | "in_chair"
  | "completed"
  | "cancelled"
  | "active"
  | "inactive"
  | "published"
  | "draft";

const VARIANTS: Record<StatusVariant, { label: string; className: string }> = {
  pending: {
    label: "Kutilmoqda",
    className: "bg-warning/15 text-warning-foreground border-warning/35 dark:text-warning",
  },
  confirmed: {
    label: "Tasdiqlangan",
    className: "bg-info/10 text-info border-info/25",
  },
  in_chair: {
    label: "Kresloda",
    className: "bg-foreground text-background border-foreground",
  },
  completed: {
    label: "Yakunlandi",
    className: "bg-success/15 text-success border-success/20",
  },
  cancelled: {
    label: "Bekor qilindi",
    className: "bg-destructive/10 text-destructive border-destructive/20",
  },
  active: {
    label: "Faol",
    className: "bg-success/15 text-success border-success/20",
  },
  inactive: {
    label: "Faol emas",
    className: "bg-muted text-muted-foreground border-border",
  },
  published: {
    label: "Chiqarilgan",
    className: "bg-foreground text-background border-foreground",
  },
  draft: {
    label: "Tekshiruvda",
    className: "bg-muted text-muted-foreground border-border",
  },
};

export function StatusBadge({
  status,
  className,
  label,
}: {
  status: StatusVariant | string;
  className?: string;
  label?: string;
}) {
  const v = (VARIANTS as Record<string, { label: string; className: string }>)[status] ?? {
    label: status || "—",
    className: "bg-muted text-muted-foreground border-border",
  };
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
