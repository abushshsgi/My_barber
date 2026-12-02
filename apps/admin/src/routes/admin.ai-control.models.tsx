import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminDataTable, AdminSectionCard } from "@/components/admin/AdminPageShell";
import { Switch } from "@/components/ui/switch";
import { fetchAiControlModels, patchAiControlModel } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/ai-control/models")({
  component: AiControlModelsPage,
});

function AiControlModelsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "ai-control", "models"], queryFn: fetchAiControlModels });
  const toggle = useMutation({
    mutationFn: ({ model_id, is_active }: { model_id: string; is_active: boolean }) =>
      patchAiControlModel(model_id, { is_active }),
    onSuccess: () => {
      toast.success("Model yangilandi");
      void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "models"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Xato"),
  });

  return (
    <AdminSectionCard
      title="Provider modellari"
      description="Registry — faol model try-on/LLM yo'nalishini belgilaydi."
    >
      <AdminQueryBoundary
        isLoading={q.isLoading}
        isError={q.isError}
        error={q.error}
        onRetry={() => void q.refetch()}
        isEmpty={!q.isLoading && !q.data?.length}
        emptyTitle="Registry bo'sh"
        emptyDescription="ensure_default_registry deployda registryni to'ldiradi."
      >
        {q.data?.length ? (
        <AdminDataTable stickyHeader>
          <thead className="text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
            <tr>
              <th className="py-2 pr-4">Provider</th>
              <th className="py-2 pr-4">Model</th>
              <th className="py-2 pr-4">Features</th>
              <th className="py-2">Active</th>
            </tr>
          </thead>
          <tbody>
            {q.data.map((row) => (
              <tr key={row.model_id} className="border-b border-border/60">
                <td className="py-3 pr-4">{row.provider}</td>
                <td className="py-3 pr-4 font-mono text-xs">{row.model_id}</td>
                <td className="py-3 pr-4 text-xs text-muted-foreground max-w-md truncate">
                  {(row.supported_features || []).join(", ")}
                </td>
                <td className="py-3">
                  <Switch
                    checked={row.is_active}
                    disabled={toggle.isPending}
                    onCheckedChange={(v) => toggle.mutate({ model_id: row.model_id, is_active: v })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </AdminDataTable>
        ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}