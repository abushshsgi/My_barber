import { createFileRoute } from "@tanstack/react-router";
import { PayoutsShell } from "@/components/admin/BusinessAccountsShell";

export const Route = createFileRoute("/admin/payouts")({
  component: PayoutsShell,
});
