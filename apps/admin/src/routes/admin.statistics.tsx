import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { AdminSectionLayout } from "@/components/admin/AdminSectionLayout";
import { STATISTICS_SECTION_TABS } from "@/components/admin/StatisticsShell";

export const Route = createFileRoute("/admin/statistics")({
  component: StatisticsLayout,
});

function StatisticsLayout() {
  const { pathname } = useLocation();
  const hideTabs =
    pathname.startsWith("/admin/statistics/wallet") ||
    pathname.startsWith("/admin/statistics/agents");

  if (hideTabs) {
    return <Outlet />;
  }

  return (
    <AdminSectionLayout
      title="Statistikalar"
      description="Real vaqt, daromad, bronlar va mijozlar — auditdan olingan haqiqiy ko'rsatkichlar."
      tabs={STATISTICS_SECTION_TABS}
    >
      <Outlet />
    </AdminSectionLayout>
  );
}
