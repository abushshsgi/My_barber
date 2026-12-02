import type { ComponentProps, ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export type AdminSectionTab = {
  to: string;
  label: string;
  exact?: boolean;
  params?: Record<string, string>;
  matchPrefix?: string;
};

export function AdminSectionFrame({
  children,
  className,
  width = "wide",
}: {
  children: ReactNode;
  className?: string;
  width?: "wide" | "full";
}) {
  const maxW = width === "full" ? "max-w-none" : "max-w-[1400px]";
  return (
    <div className={cn("mx-auto space-y-6 p-4 sm:p-6 lg:p-8", maxW, className)}>{children}</div>
  );
}

export function AdminSectionTabNav({
  tabs,
  className,
  sticky = true,
}: {
  tabs: readonly AdminSectionTab[];
  className?: string;
  sticky?: boolean;
}) {
  const { pathname } = useLocation();
  return (
    <div
      className={cn(
        sticky &&
          "-mx-1 space-y-2 bg-background/95 px-1 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80",
        sticky && "sticky top-0 z-20",
        className,
      )}
    >
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted/80 p-1.5 shadow-card">
        {tabs.map((tab) => {
          const matchPrefix = tab.matchPrefix;
          const active = matchPrefix
            ? pathname === matchPrefix || pathname.startsWith(`${matchPrefix}/`)
            : tab.exact
              ? pathname === tab.to || pathname === `${tab.to}/`
              : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
          const linkProps: ComponentProps<typeof Link> = { to: tab.to };
          if (tab.params) {
            linkProps.params = tab.params;
          }
          return (
            <Link
              key={tab.label}
              {...linkProps}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-background text-foreground shadow-sm ring-1 ring-border"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function AdminSectionLayout({
  title,
  description,
  eyebrow = "Mysaloon Admin",
  actions,
  tabs,
  children,
  hideTabs,
  width = "wide",
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  tabs?: readonly AdminSectionTab[];
  children: ReactNode;
  hideTabs?: boolean;
  width?: "wide" | "full";
}) {
  return (
    <AdminSectionFrame width={width}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{eyebrow}</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground mt-1 truncate">
            {title}
          </h1>
          {description ? (
            <p className="text-sm text-muted-foreground mt-2 max-w-2xl leading-relaxed">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
      </header>
      {tabs && !hideTabs ? <AdminSectionTabNav tabs={tabs} /> : null}
      {children}
    </AdminSectionFrame>
  );
}