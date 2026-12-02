import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function AdminPageShell({
  title,
  description,
  actions,
  children,
  className,
  width = "wide",
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  width?: "wide" | "narrow" | "full";
}) {
  const maxW =
    width === "narrow" ? "max-w-2xl" : width === "full" ? "max-w-none" : "max-w-[1400px]";

  return (
    <div className={cn("p-4 sm:p-6 lg:p-8 mx-auto space-y-6", maxW, className)}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Mysaloon Admin</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground mt-1 truncate">
            {title}
          </h1>
          {description ? <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function AdminSectionCard({
  title,
  description,
  children,
  className,
  action,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "bg-card rounded-2xl border border-border shadow-card overflow-hidden flex flex-col",
        className,
      )}
    >
      <div className="px-5 py-4 sm:px-6 border-b border-border flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-medium text-foreground">{title}</h2>
          {description ? <p className="text-xs text-muted-foreground mt-0.5">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className="p-5 sm:p-6 flex-1 min-h-0">{children}</div>
    </section>
  );
}

export function AdminDataTable({
  children,
  stickyHeader,
}: {
  children: ReactNode;
  stickyHeader?: boolean;
}) {
  return (
    <motionless
      className={cn("overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6", stickyHeader && "max-h-[70vh] overflow-y-auto")}
    >
      <table className="w-full text-left text-sm">{children}</table>
    </motionless>
  );
}

export function AdminQuickLink({
  to,
  label,
  hint,
  icon: Icon,
}: {
  to: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 shadow-card transition-colors hover:bg-muted/40 hover:border-foreground/20"
    >
      <div className="flex items-center justify-between gap-2">
        <Icon className="size-5 text-muted-foreground group-hover:text-foreground transition-colors" />
        <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground">→</span>
      </div>
      <div>
        <div className="font-medium text-foreground text-sm">{label}</div>
        {hint ? <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{hint}</p> : null}
      </div>
    </Link>
  );
}

function motionless({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}