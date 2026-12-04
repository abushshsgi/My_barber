import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/academy/guides")({
  component: AdminAcademyGuidesLayout,
});

/** List and editor are sibling child routes. */
function AdminAcademyGuidesLayout() {
  return <Outlet />;
}