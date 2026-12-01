import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [newBody, setNewBody] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [abEnabled, setAbEnabled] = useState(false);
  const [abPercent, setAbPercent] = useState("50");
  const [abVersionB, setAbVersionB] = useState("");

  const activate = useMutation({
    mutationFn: (versionId: number) =>
      postAiControlPromptVersionAction(templateId, { action: "activate", version_id: versionId }),
    onSuccess: () => {
      toast.success("Active version yangilandi");
      void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "prompt-versions", templateId] });
    },
  });
  const createVersion = useMutation({
    mutationFn: () =>
      postAiControlPromptVersionAction(templateId, {
        action: "create_version",
        body: newBody,
        change_notes: newNotes,
      }),
    onSuccess: () => {
      toast.success("Yangi versiya yaratildi");
      setNewBody("");
      setNewNotes("");
      void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "prompt-versions", templateId] });
    },
  });
  const setAb = useMutation({
    mutationFn: () =>
      postAiControlPromptVersionAction(templateId, {
        action: "set_ab",
        ab_enabled: abEnabled,
        ab_traffic_percent_b: Number(abPercent) || 50,
        ab_version_b_id: abVersionB ? Number(abVersionB) : undefined,
      }),
    onSuccess: () => toast.success("A/B sozlandi"),
  });

  if (q.isLoading || !q.data) return <CardSkeleton className="h-64" />;
  return (
    <div className="space-y-4">
      <Link to="/admin/ai-control/prompts" className="text-xs text-muted-foreground hover:text-foreground">
        ← Prompts
      </Link>
      <div className="rounded-xl border border-border p-4 space-y-2">
        <h2 className="text-sm font-semibold">Yangi versiya</h2>
        <textarea
          className="min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-xs font-mono"
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          placeholder="Prompt body"
        />
        <Input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Change notes" />
        <Button size="sm" disabled={createVersion.isPending} onClick={() => createVersion.mutate()}>
          Versiya qo'shish
        </Button>
      </div>
      <div className="rounded-xl border border-border p-4 space-y-2 text-sm">
        <h2 className="font-semibold">A/B test</h2>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={abEnabled} onChange={(e) => setAbEnabled(e.target.checked)} />
          A/B yoqilgan
        </label>
        <Input value={abPercent} onChange={(e) => setAbPercent(e.target.value)} placeholder="Traffic % B" />
        <Input value={abVersionB} onChange={(e) => setAbVersionB(e.target.value)} placeholder="Version B ID" />
        <Button size="sm" variant="outline" onClick={() => setAb.mutate()}>
          A/B saqlash
        </Button>
      </div>
      <div className="space-y-3">
        {q.data.versions.map((v) => (
          <article key={v.id} className="rounded-xl border border-border p-3 text-sm">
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
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-xs text-muted-foreground">{v.body}</pre>
          </article>
        ))}
      </div>
    </div>
  );
}