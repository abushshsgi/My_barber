import { Outlet, useLocation } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { AdminSectionLayout, type AdminSectionTab } from "@/components/admin/AdminSectionLayout";

const TABS: AdminSectionTab[] = [
  { to: "/admin/content", label: "Umumiy", exact: true },
  { to: "/admin/content/ai-writer", label: "AI Writer" },
  { to: "/admin/content/social", label: "Social Studio" },
  { to: "/admin/content/creative", label: "Creative" },
  { to: "/admin/content/brand", label: "Brand" },
  { to: "/admin/content/articles", label: "Kutubxona" },
  { to: "/admin/content/media", label: "Media" },
  { to: "/admin/content/homepage", label: "Bosh sahifa" },
  { to: "/admin/content/authors", label: "Mualliflar" },
  { to: "/admin/content/newsletter", label: "Newsletter" },
  { to: "/admin/content/calendar", label: "Kalendar" },
  { to: "/admin/content/translations", label: "Tarjima" },
  { to: "/admin/content/seo-analytics", label: "SEO" },
  { to: "/admin/content/growth", label: "Growth" },
  { to: "/admin/content/ai-jobs", label: "AI Jobs" },
  { to: "/admin/content/settings", label: "Sozlama" },
];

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
    <AdminSectionLayout
      title="Content Studio"
      description="AI tahrir, tarjima, SEO, nashr va navbat — tasdiqlanmagan maqolalar nashr qilinmaydi."
      tabs={TABS}
    >
      <Outlet />
    </AdminSectionLayout>
  );
}