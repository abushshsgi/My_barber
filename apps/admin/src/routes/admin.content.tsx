import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/admin/content" as const, label: "Umumiy", exact: true },
  { to: "/admin/content/ai-writer" as const, label: "AI Writer" },
  { to: "/admin/content/social" as const, label: "Social Studio" },
  { to: "/admin/content/creative" as const, label: "Creative" },
  { to: "/admin/content/brand" as const, label: "Brand" },
  { to: "/admin/content/articles" as const, label: "Kutubxona" },
  { to: "/admin/content/calendar" as const, label: "Kalendar" },
  { to: "/admin/content/translations" as const, label: "Tarjima" },
  { to: "/admin/content/seo-analytics" as const, label: "SEO" },
  { to: "/admin/content/ai-jobs" as const, label: "AI Jobs" },
  { to: "/admin/content/settings" as const, label: "Sozlama" },
] as const;

export const Route = createFileRoute("/admin/content")({
  component: ContentStudioLayout,
});

function ContentStudioLayout() {
  const { pathname } = useLocation();
  const onEditor =
    pathname.includes("/admin/content/articles/") && pathname.split("/").length > 4;
  if (onEditor) {
    return <Outlet />;
  }
  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="sticky top-0 z-20 -mx-1 space-y-2 bg-background/95 px-1 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
            Content Studio
          </h2>
        </div>
        <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted/80 p-1.5 shadow-card">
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
                  "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
      <Outlet />
    </div>
  );
}