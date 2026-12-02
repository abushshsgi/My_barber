import { Outlet } from "@tanstack/react-router";
import { AdminSectionLayout, type AdminSectionTab } from "@/components/admin/AdminSectionLayout";

const TABS: AdminSectionTab[] = [
  { to: "/admin/ai-control", label: "Overview", exact: true },
  { to: "/admin/ai-control/models", label: "Models" },
  { to: "/admin/ai-control/prompts", label: "Prompts" },
  { to: "/admin/ai-control/features", label: "Features" },
  { to: "/admin/ai-control/budgets", label: "Budgets" },
  { to: "/admin/ai-control/logs", label: "Logs" },
  { to: "/admin/ai-control/monitoring", label: "Monitoring" },
];

export function AiControlShell() {
  return (
    <AdminSectionLayout
      title="AI Control Center"
      description="Gemini va Runware: model, feature, byudjet, audit log va monitoring (haqiqiy usage ma'lumotlari)."
      tabs={TABS}
    >
      <Outlet />
    </AdminSectionLayout>
  );
}