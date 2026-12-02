import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { fetchAiControlFeatures, patchAiControlFeatures } from "@/lib/admin-api";

const TOGGLES: { key: keyof ReturnType<typeof defaults>; label: string }[] = [
  { key: "tryon_enabled", label: "Try-on (Runware)" },
  { key: "analyze_enabled", label: "Style analyze" },
  { key: "face_check_enabled", label: "Face check" },
  { key: "chat_enabled", label: "Morf chat" },
  { key: "content_studio_ai_enabled", label: "Content Studio AI" },
  { key: "hair_advisor_ai_enabled", label: "Hair Advisor AI" },
];

function defaults() {
  return {
    tryon_enabled: true,
    analyze_enabled: true,
    face_check_enabled: true,
    chat_enabled: true,
    content_studio_ai_enabled: true,
    hair_advisor_ai_enabled: true,
  };
}

export const Route = createFileRoute("/admin/ai-control/features")({
  component: AiControlFeaturesPage,
});

function AiControlFeaturesPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "ai-control", "features"], queryFn: fetchAiControlFeatures });
  const save = useMutation({
    mutationFn: patchAiControlFeatures,
    onSuccess: () => {
      toast.success("Feature controls saqlandi");
      void qc.invalidateQueries({ queryKey: ["admin", "ai-control", "features"] });
    },
  });
  return (
    <AdminSectionCard
      title="Feature controls"
      description="Platform bo'ylab AI funksiyalarni yoqish/o'chirish (backend saqlanadi)."
    >
      <AdminQueryBoundary
        isLoading={q.isLoading}
        isError={q.isError}
        error={q.error}
        onRetry={() => void q.refetch()}
      >
        {q.data ? (
          <motionless className="space-y-3">
            {TOGGLES.map((t) => (
              <div
                key={t.key}
                className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-muted/20 px-4 py-3"
              >
                <span className="text-sm font-medium">{t.label}</span>
                <Switch
                  checked={Boolean(q.data[t.key])}
                  onCheckedChange={(v) => save.mutate({ [t.key]: v })}
                  disabled={save.isPending}
                />
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => void q.refetch()}>
              Yangilash
            </Button>
          </motionless>
        ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}