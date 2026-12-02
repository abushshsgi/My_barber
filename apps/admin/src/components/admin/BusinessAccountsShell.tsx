import { Outlet } from "@tanstack/react-router";
import { AdminSectionLayout } from "@/components/admin/AdminSectionLayout";

export function HisobRaqamShell() {
  return (
    <AdminSectionLayout
      title="Sartarosh hisob raqamlari"
      description="Hamyonlar, lock/unlock va QR bog'lanish — moliyaviy yaxlitlikni buzmasdan boshqarish."
      hideTabs
    >
      <Outlet />
    </AdminSectionLayout>
  );
}

export function PayoutsShell() {
  return (
    <AdminSectionLayout
      title="Payoutlar"
      description="Sartaroshlarga chiqim so'rovlari — holat, tasdiq va tarix."
      hideTabs
    >
      <Outlet />
    </AdminSectionLayout>
  );
}