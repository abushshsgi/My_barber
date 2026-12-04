import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { ContentAiProviderDiagnostics } from "@/components/content/ContentAiProviderDiagnostics";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/content/settings")({
  component: ContentSettingsPage,
});

function ContentSettingsPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <ContentAiProviderDiagnostics />
      <AdminSectionCard
        title="Model va byudjet"
        description="Gemini model registry, feature flag va kunlik limitlar — markaziy AI Control orqali boshqariladi."
      >
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="default" size="sm">
            <Link to="/admin/ai-control/models">Modellar</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/ai-control/budgets">Byudjetlar</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/ai-control/features">Feature flaglar</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/content/ai-jobs">Job monitoring</Link>
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Production: CONTENT_AI_MOCK_ONLY faqat ataylab yoqilganda jonli Gemini bloklanadi. Kalitlar server
          muhitida saqlanadi — frontendda ko‘rsatilmaydi.
        </p>
      </AdminSectionCard>
    </div>
  );
}