import { createFileRoute } from "@tanstack/react-router";
import { AiControlShell } from "@/components/admin/AiControlShell";

export const Route = createFileRoute("/admin/ai-control")({
  component: AiControlShell,
});