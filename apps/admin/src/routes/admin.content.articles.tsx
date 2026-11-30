import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/articles")({
  component: () => <Outlet />,
});