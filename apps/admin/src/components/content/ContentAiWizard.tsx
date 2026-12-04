import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  fetchAdminContentAiJobs,
  fetchAdminContentAiProviderStatus,
  postAdminContentAiApply,
  postAdminContentAiJob,
  postAdminContentAiIssueAction,
  postAdminContentAiReview,
  type AdminContentAiJob,
} from "@/lib/admin-api";

const OPS: { id: AdminContentAiJob["operation"]; label: string }[] = [
  { id: "generate_outline", label: "Reja (outline)" },
  { id: "generate_draft", label: "Qoralama" },
  { id: "rewrite", label: "Qayta yozish" },
  { id: "summarize", label: "Qisqartirish" },
  { id: "seo_assist", label: "SEO" },
  { id: "translate", label: "Tarjima" },
  { id: "internal_links", label: "Ichki havolalar" },
];

export function ContentAiWizard({
  articleId,
  onApplied,
  extraInput,
}: {
  articleId: string;
  onApplied?: () => void;
  extraInput?: Record<string, unknown>;
}) {
  const status = useQuery({
    queryKey: ["admin", "content", "ai-status"],
    queryFn: fetchAdminContentAiProviderStatus,
  });
  const jobs = useQuery({
    queryKey: ["admin", "content", "ai-jobs", articleId],
    queryFn: () => fetchAdminContentAiJobs(articleId),
  });
  const providerState = status.data?.state ?? "unknown";
  const review = useMutation({
    mutationFn: () => postAdminContentAiReview(articleId),
    onSuccess: () => {
      void jobs.refetch();
      toast.success(
        status.data?.state === "fixture"
          ? "Sinov fixture tahlili saqlandi (sintetik — haqiqiy Gemini emas)"
          : "AI tahlil yakunlandi",
      );
    },
    onError: () => toast.error("AI tahlil muvaffaqiyatsiz"),
  });
  const runOp = useMutation({
    mutationFn: (operation: string) => postAdminContentAiJob(articleId, operation, extraInput),
    onSuccess: () => {
      void jobs.refetch();
      toast.success(
        status.data?.state === "fixture"
          ? "Sintetik fixture job yakunlandi (CI/mock — haqiqiy AI emas)"
          : "AI job yakunlandi",
      );
    },
    onError: () => toast.error("AI job muvaffaqiyatsiz yoki provayder ulanmagan"),
  });
  const apply = useMutation({
    mutationFn: (jobId: string) => postAdminContentAiApply(jobId),
    onSuccess: () => {
      void jobs.refetch();
      onApplied?.();
      toast.success("Tanlangan AI natija qo'llanildi (tasdiq talab qilinadi)");
    },
    onError: () => toast.error("Qo'llash muvaffaqiyatsiz — revision tekshiring"),
  });

  const issueAction = useMutation({
    mutationFn: ({ issueId, action }: { issueId: string; action: "accept" | "reject" | "apply" }) =>
      postAdminContentAiIssueAction(issueId, action),
    onSuccess: () => {
      void jobs.refetch();
      onApplied?.();
      toast.success("Tahlil punkti yangilandi");
    },
    onError: () => toast.error("Amal muvaffaqiyatsiz"),
  });

  const latest = jobs.data?.[0];
  const reviewJob = jobs.data?.find((j) => j.operation === "editorial_review" && j.review_issues?.length);
  const isSynthetic = Boolean(status.data?.is_synthetic);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Provayder:</span>
        <span className="font-medium text-foreground">{status.data?.provider ?? providerState}</span>
        <span className="text-muted-foreground">({providerState})</span>
        {isSynthetic ? (
          <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700">
            Sintetik fixture — haqiqiy AI javobi emas
          </span>
        ) : null}
        {providerState === "unavailable" ? (
          <span className="text-amber-600">
            Jonli Gemini o&apos;chirilgan (CONTENT_AI_MOCK_ONLY) yoki kalit yo&apos;q.
          </span>
        ) : null}
        {providerState === "ready" ? (
          <span className="text-emerald-700">Jonli Gemini (haqiqiy AI).</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={review.isPending} onClick={() => review.mutate()}>
          Tahrir tahlili
        </Button>
        {OPS.map((op) => (
          <Button
            key={op.id}
            size="sm"
            variant="outline"
            disabled={runOp.isPending || providerState === "unavailable"}
            onClick={() => runOp.mutate(op.id)}
          >
            {op.label}
          </Button>
        ))}
      </div>
      {reviewJob?.review_issues?.length ? (
        <ul className="space-y-2 text-xs">
          <p className="font-medium">Tahrir tahlili — {reviewJob.review_issues.length} muammo</p>
          {reviewJob.review_issues.map((issue) => (
            <li key={issue.id} className="rounded-lg border border-border p-2">
              <p className="font-medium">
                {issue.category} · {issue.severity} · {issue.section}
              </p>
              <p className="text-muted-foreground">{issue.explanation}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                <Button size="sm" variant="outline" disabled={issueAction.isPending} onClick={() => issueAction.mutate({ issueId: issue.id, action: "accept" })}>
                  Qabul
                </Button>
                <Button size="sm" variant="ghost" disabled={issueAction.isPending} onClick={() => issueAction.mutate({ issueId: issue.id, action: "reject" })}>
                  Rad
                </Button>
                {issue.suggested_correction ? (
                  <Button size="sm" disabled={issueAction.isPending} onClick={() => issueAction.mutate({ issueId: issue.id, action: "apply" })}>
                    Qo&apos;llash
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {latest ? (
        <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
          <p className="font-medium">
            {latest.operation} · {latest.status} · {latest.provider}
            {latest.is_synthetic ? " · sintetik" : ""}
          </p>
          <p className="mt-1 text-muted-foreground">
            Tokenlar: {latest.input_tokens}/{latest.output_tokens} · ${latest.estimated_cost_usd}
          </p>
          {latest.error_message ? <p className="mt-1 text-destructive">{latest.error_message}</p> : null}
          {latest.is_stale ? <p className="mt-1 text-amber-600">Eskirgan — qayta generatsiya qiling.</p> : null}
          {latest.status === "completed" && !latest.is_stale ? (
            <Button size="sm" className="mt-2" variant="default" onClick={() => apply.mutate(latest.id)}>
              Natijani qo&apos;llash
            </Button>
          ) : null}
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all text-[10px]">
            {JSON.stringify(latest.result_payload ?? {}, null, 2)}
          </pre>
        </div>
      ) : null}
    </div>
  );
}