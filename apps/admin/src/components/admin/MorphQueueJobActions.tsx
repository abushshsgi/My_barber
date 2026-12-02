import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { postMorphAiQueueJobAction } from "@/lib/admin-api";

function canCancelStatus(status: string) {
  const s = status.toLowerCase();
  return s === "pending" || s === "queued" || s === "processing" || s === "retrying";
}

function canRetryStatus(status: string) {
  const s = status.toLowerCase();
  return s === "failed" || s === "cancelled";
}

export function MorphQueueJobActions({
  jobId,
  status,
  compact,
}: {
  jobId: string;
  status: string;
  compact?: boolean;
}) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "morph-ai", "queue"] });
    void qc.invalidateQueries({ queryKey: ["admin", "morph-ai", "list", "queue"] });
  };

  const cancel = useMutation({
    mutationFn: () => postMorphAiQueueJobAction({ action: "cancel_job", job_id: jobId }),
    onSuccess: () => {
      toast.success("Job bekor qilindi");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const retry = useMutation({
    mutationFn: () => postMorphAiQueueJobAction({ action: "retry_job", job_id: jobId }),
    onSuccess: () => {
      toast.success("Job navbatga qayta qo'shildi");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const busy = cancel.isPending || retry.isPending;
  const size = compact ? "sm" : "sm";

  return (
    <div className="flex flex-wrap gap-1">
      <Button
        type="button"
        size={size}
        variant="outline"
        disabled={!canRetryStatus(status) || busy}
        onClick={() => retry.mutate()}
      >
        Qayta
      </Button>
      <Button
        type="button"
        size={size}
        variant="outline"
        disabled={!canCancelStatus(status) || busy}
        onClick={() => cancel.mutate()}
      >
        Bekor
      </Button>
    </div>
  );
}