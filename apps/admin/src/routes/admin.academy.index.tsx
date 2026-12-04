import { createFileRoute } from "@tanstack/react-router";
import { AdminAcademyPage } from "@/components/guides/AdminAcademyPage";

export const Route = createFileRoute("/admin/academy/")({
  component: AdminAcademyPage,
});