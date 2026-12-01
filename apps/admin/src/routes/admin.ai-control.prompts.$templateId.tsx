import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Button } from "@/components/ui/button";
import { fetchAiControlPromptVersions, postAiControlPromptVersionAction } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/ai-control/prompts/$templateId")({
  component: AiControlPromptVersionsPage,
});

function AiControlPromptVersionsPage() {
  const { templateId } = Route.useParams();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin", "ai-control", "prompt-versions", templateId],
    queryFn: () => fetchAiControlPromptVersions(templateId),
  });
  const activate = useMutation({
    mutationFn: (versionId: number) =>
      postAiControlPromptVersionAction(templateId, { action: "activate", version_id: versionId }),
    onSuccess: () => {
      toast.success("Active version yangilandi");
      void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "prompt-versions", templateId] });
    },
  });
  if (q.isLoading || !q.data) return <CardSkeleton className="h-64" />;
  return (
    <motionless className="space-y-3">
      {q.data.versions.map((v) => (
        <motionless key={v.id} className="rounded-xl border border-border p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-mono">
              v{v.version} {v.is_active ? "(active)" : ""}
            </span>
            {!v.is_active ? (
              <Button size="sm" variant="outline" onClick={() => activate.mutate(v.id)}>
                Activate
              </Button>
            ) : null}
          </div>
          <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap text-xs text-muted-foreground">{v.body}</pre>
        </motionless>
      ))}
    </motionless>
  );
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}