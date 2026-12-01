import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Switch } from "@/components/ui/switch";
import { fetchAiControlModels, patchAiControlModel } from "@/lib/admin-api";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/admin/ai-control/models")({
  component: AiControlModelsPage,
});

function AiControlModelsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "ai-control", "models"], queryFn: fetchAiControlModels });
  const toggle = useMutation({
    mutationFn: ({ model_id, is_active }: { model_id: string; is_active: boolean }) =>
      patchAiControlModel(model_id, { is_active }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "models"] }),
  });
  if (q.isLoading || !q.data) return <CardSkeleton className="h-64" />;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b text-left text-muted-foreground">
          <th className="py-2">Provider</th>
          <th>Model</th>
          <th>Features</th>
          <th>Active</th>
        </tr>
      </thead>
      <tbody>
        {q.data.map((row) => (
          <tr key={row.model_id} className="border-b border-border/60">
            <td className="py-2">{row.provider}</td>
            <td className="font-mono text-xs">{row.model_id}</td>
            <td className="text-xs">{(row.supported_features || []).join(", ")}</td>
            <td>
              <Switch
                checked={row.is_active}
                onCheckedChange={(v) => toggle.mutate({ model_id: row.model_id, is_active: v })}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}