import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { fetchAiControlBudgets, patchAiControlBudget } from "@/lib/admin-api";
import { useState } from "react";

export const Route = createFileRoute("/admin/ai-control/budgets")({
  component: AiControlBudgetsPage,
});

function AiControlBudgetsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "ai-control", "budgets"], queryFn: fetchAiControlBudgets });
  const save = useMutation({
    mutationFn: patchAiControlBudget,
    onSuccess: () => {
      toast.success("Byudjet yangilandi");
      void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "budgets"] });
    },
  });
  const rows = q.data ?? [];
  return (
    <AdminSectionCard
      title="Feature byudjetlari"
      description="Kunlik USD cap, enforce va concurrent limit — try-on/Gemini xarajatlarini boshqarish."
    >
      <AdminQueryBoundary
        isLoading={q.isLoading}
        isError={q.isError}
        error={q.error}
        onRetry={() => void q.refetch()}
      >
        <div className="space-y-3">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Hali feature byudjeti yo&apos;q — quyidagidan qo&apos;shing.</p>
          ) : null}
          {rows.map((row) => (
            <BudgetRow
              key={row.feature_key}
              row={row}
              onSave={(patch) => save.mutate({ feature_key: row.feature_key, ...patch })}
            />
          ))}
          <NewBudgetForm onAdd={(patch) => save.mutate(patch)} />
        </div>
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}

function BudgetRow({
  row,
  onSave,
}: {
  row: { feature_key: string; daily_budget_usd: string; budget_enforce: boolean; max_concurrent: number };
  onSave: (p: { daily_budget_usd?: string; budget_enforce?: boolean; max_concurrent?: number }) => void;
}) {
  const [cap, setCap] = useState(row.daily_budget_usd);
  const [conc, setConc] = useState(String(row.max_concurrent));
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3 text-sm">
      <span className="font-mono font-medium">{row.feature_key}</span>
      <Input className="w-28" value={cap} onChange={(e) => setCap(e.target.value)} />
      <Input className="w-20" value={conc} onChange={(e) => setConc(e.target.value)} title="max concurrent" />
      <Switch checked={row.budget_enforce} onCheckedChange={(v) => onSave({ budget_enforce: v })} />
      <Button size="sm" onClick={() => onSave({ daily_budget_usd: cap, max_concurrent: Number(conc) || 0 })}>
        Saqlash
      </Button>
    </div>
  );
}

function NewBudgetForm({ onAdd }: { onAdd: (p: Record<string, unknown>) => void }) {
  const [feature, setFeature] = useState("tryon");
  return (
    <div className="flex gap-2 text-sm">
      <Input placeholder="feature_key" value={feature} onChange={(e) => setFeature(e.target.value)} />
      <Button size="sm" variant="secondary" onClick={() => onAdd({ feature_key: feature, daily_budget_usd: "5", budget_enforce: false })}>
        Qator qo&apos;shish
      </Button>
    </div>
  );
}