import { createFileRoute } from "@tanstack/react-router";
import { HisobRaqamShell } from "@/components/admin/BusinessAccountsShell";

export const Route = createFileRoute("/admin/hisob-raqam")({
  component: HisobRaqamShell,
});
