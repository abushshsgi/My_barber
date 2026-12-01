import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentAiProviderStatus } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/content/settings")({
  component: ContentSettingsPage,
});

function ContentSettingsPage() {
  const status = useQuery({
    queryKey: ["admin", "content", "ai-status"],
    queryFn: fetchAdminContentAiProviderStatus,
  });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Content Studio sozlama</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">AI provayder</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>Holat: {status.data?.state}</p>
          <p>Mock only: {String(status.data?.content_ai_mock_only)}</p>
          <p className="text-muted-foreground">Prompt va model registry — AI Control Center.</p>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/ai-control/features">AI Control</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}