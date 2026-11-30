import { Loader2, RotateCcw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { tryOnPhaseCopy } from "@mybarber/shared/morf-tryon-job";
import type { AiStyleTryOnJobResponse } from "@/lib/api/ai";
import { cn } from "@/lib/utils";

type Props = {
  job: AiStyleTryOnJobResponse | null | undefined;
  busy?: boolean;
  onCancel?: () => void;
  onRetry?: () => void;
  className?: string;
  compact?: boolean;
};

export function MorfTryOnJobStatus({ job, busy, onCancel, onRetry, className, compact }: Props) {
  const { t } = useTranslation();
  if (!job) return null;
  const terminal = job.status === "completed" || job.status === "cancelled";
  if (terminal && job.status === "completed") return null;

  const copy = tryOnPhaseCopy(job);
  const showRetry =
    Boolean(onRetry) && (job.status === "failed" || job.retryable) && job.status !== "cancelled";
  const showCancel =
    Boolean(onCancel) &&
    !showRetry &&
    (job.status === "queued" ||
      job.status === "pending" ||
      job.status === "processing" ||
      job.status === "retrying");

  return (
    <div
      className={cn(
        "rounded-2xl border border-border/80 bg-surface/95 px-3 py-2.5 shadow-sm",
        compact && "px-2.5 py-2",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-2">
        {!showRetry ? (
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin opacity-80" />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className={cn("font-bold text-foreground", compact ? "text-[11px]" : "text-xs")}>
            {copy.title}
          </p>
          {copy.hint ? (
            <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">{copy.hint}</p>
          ) : null}
          {job.status === "failed" && job.detail ? (
            <p className="mt-0.5 text-[10px] text-destructive">{job.detail}</p>
          ) : null}
        </div>
      </div>
      {showCancel || showRetry ? (
        <div className="mt-2 flex gap-2">
          {showCancel ? (
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-xl border border-border text-[11px] font-bold touch-manipulation disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              {t("common.cancel", { defaultValue: "Bekor qilish" })}
            </button>
          ) : null}
          {showRetry ? (
            <button
              type="button"
              disabled={busy}
              onClick={onRetry}
              className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-foreground text-[11px] font-bold text-background touch-manipulation disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("aiStylePage.retryTryOn", { defaultValue: "Qayta urinish" })}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
