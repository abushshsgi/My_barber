import { Outlet } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { AdminSectionLayout, type AdminSectionTab } from "@/components/admin/AdminSectionLayout";

const TABS: AdminSectionTab[] = [
  { to: "/admin/parvarish", label: "Umumiy", exact: true },
  { to: "/admin/parvarish/catalog", label: "Katalog" },
  { to: "/admin/parvarish/ingredients", label: "Ingredientlar" },
  { to: "/admin/parvarish/unknown-ingredients", label: "Noma'lum" },
  { to: "/admin/parvarish/operations", label: "AI ops" },
  { to: "/admin/parvarish/tarkib", label: "Tarkib" },
  { to: "/admin/parvarish/ob-havo", label: "Ob-havo" },
  { to: "/admin/parvarish/profiles", label: "Soch tahlili" },
  { to: "/admin/parvarish/likes", label: "Likes" },
  { to: "/admin/parvarish/verification", label: "Tekshiruv" },
  { to: "/admin/parvarish/missing-products", label: "Yo'q mahsulotlar" },
];

export const Route = createFileRoute("/admin/parvarish")({
  component: ParvarishLayout,
});

function ParvarishLayout() {
  return (
    <AdminSectionLayout
      title="Hair Advisor (Parvarish)"
      description="Katalog, ingredientlar, skaner, AI ops va mahsulot tekshiruvi — xavfsizlik va tasdiqlash qoidalari saqlanadi."
      tabs={TABS}
    >
      <Outlet />
    </AdminSectionLayout>
  );
}
