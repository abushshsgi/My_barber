import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/admin/ai-control", label: "Overview", exact: true },
  { to: "/admin/ai-control/models", label: "Models" },
  { to: "/admin/ai-control/prompts", label: "Prompts" },
  { to: "/admin/ai-control/features", label: "Features" },
  { to: "/admin/ai-control/budgets", label: "Budgets" },
  { to: "/admin/ai-control/logs", label: "Logs" },
  { to: "/admin/ai-control/monitoring", label: "Monitoring" },
] as const;

export function AiControlShell() {
  const { pathname } = useLocation();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-semibold">AI Control Center</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gemini + Runware — real monitoring, budgets, prompts (no simulated metrics).
        </p>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted/80 p-1.5">
        {TABS.map((tab) => {
          const active =
            "exact" in tab && tab.exact
              ? pathname === tab.to || pathname === `${tab.to}/`
              : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                "shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
      <Outlet />
    </div>
  );
}