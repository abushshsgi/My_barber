import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminSectionLayout } from "@/components/admin/AdminSectionLayout";
import { MORPH_AI_SECTION_TABS } from "@/components/admin/MorphAiShell";

export const Route = createFileRoute("/admin/morph-ai")({
  component: MorphAiLayout,
});

function MorphAiLayout() {
  return (
    <AdminSectionLayout
      title="Morf AI Studio"
      description="Studio, gallery, chat, navbat va katalog — shaxsiy media HMAC imzosi (v3.2.2) saqlanadi."
      tabs={MORPH_AI_SECTION_TABS}
    >
      <Outlet />
    </AdminSectionLayout>
  );
}
