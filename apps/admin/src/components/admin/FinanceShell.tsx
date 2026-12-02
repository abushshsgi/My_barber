import { Outlet } from "@tanstack/react-router";
import { AdminSectionLayout, type AdminSectionTab } from "@/components/admin/AdminSectionLayout";

export const FINANCE_SECTION_TABS: AdminSectionTab[] = [
  { to: "/admin/finance", label: "Daromad", exact: true },
  { to: "/admin/finance/transactions", label: "Tranzaksiyalar" },
  { to: "/admin/finance/deposits", label: "Depozitlar" },
  { to: "/admin/finance/deposits-overdue", label: "Muddati o'tgan" },
  { to: "/admin/finance/deposits-stats", label: "Depozit stat." },
  { to: "/admin/finance/frozen", label: "Muzlatilgan" },
  { to: "/admin/finance/gifts", label: "Sovg'alar" },
  { to: "/admin/finance/gift-designs", label: "Dizaynlar" },
  { to: "/admin/finance/promotions", label: "Aksiyalar" },
  { to: "/admin/finance/payme", label: "Payme" },
  { to: "/admin/finance/payouts", label: "Platform payout" },
  { to: "/admin/finance/qr-payments", label: "QR to'lovlar" },
];

export function FinanceShell() {
  return (
    <AdminSectionLayout
      title="Moliya va daromad"
      description="Platforma daromadi, depozitlar, sovg'alar, Payme va QR — barcha pul oqimlari bir joyda."
      tabs={FINANCE_SECTION_TABS}
    >
      <Outlet />
    </AdminSectionLayout>
  );
}