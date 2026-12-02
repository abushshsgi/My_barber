import { createFileRoute } from "@tanstack/react-router";
import { FinanceShell } from "@/components/admin/FinanceShell";

export const Route = createFileRoute("/admin/finance")({
  component: FinanceShell,
});
