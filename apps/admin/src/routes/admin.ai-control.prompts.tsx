import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { fetchAiControlPrompts } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/ai-control/prompts")({
  component: AiControlPromptsPage,
});

function AiControlPromptsPage() {
  const q = useQuery({ queryKey: ["admin", "ai-control", "prompts"], queryFn: fetchAiControlPrompts });
  if (q.isLoading || !q.data) return <CardSkeleton className="h-48" />;
  return (
    <ul className="space-y-2 text-sm">
      {q.data.map((row) => (
        <li key={row.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
          <div>
            <p className="font-medium">
              {row.feature_key} / {row.slug}
            </p>
            <p className="text-xs text-muted-foreground">
              v#{row.active_version_id ?? "—"} · {row.versions_count} versions · A/B {row.ab_enabled ? "on" : "off"}
            </p>
          </div>
          <Link to="/admin/ai-control/prompts/$templateId" params={{ templateId: String(row.id) }} className="text-primary text-xs">
            Versions
          </Link>
        </li>
      ))}
    </ul>
  );
}