import { Outlet, useLocation } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { ContentStudioShell } from "@/components/admin/ContentStudioShell";

export const Route = createFileRoute("/admin/content")({
  component: ContentStudioLayout,
});

function ContentStudioLayout() {
  const { pathname } = useLocation();
  const onEditor =
    pathname.includes("/admin/content/articles/") && pathname.split("/").length > 4;
  if (onEditor) {
    return <Outlet />;
  }
  return <ContentStudioShell />;
}