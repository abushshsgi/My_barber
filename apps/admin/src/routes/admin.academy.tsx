import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/academy")({
  component: AdminAcademyLayout,
});

/** Layout — overview, guides, and editor render in child routes. */
function AdminAcademyLayout() {
  return <Outlet />;
}