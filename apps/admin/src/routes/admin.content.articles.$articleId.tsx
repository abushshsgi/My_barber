import { Link, createFileRoute } from "@tanstack/react-router";
import { MarkdownInsertToolbar } from "@/components/content/MarkdownInsertToolbar";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  fetchAdminContentArticle,
  fetchAdminContentRevisions,
  fetchAdminContentSlugLocales,
  fetchAdminContentAiJobs,
  postAdminContentAiReview,
  postAdminContentPublish,
  postAdminContentUnpublish,
  postAdminContentWorkflow,
  restoreAdminContentRevision,
  type AdminContentArticle,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { saveStateLabel, useArticleSaveState } from "@/features/content-studio/use-article-save-state";
import { ContentAiWizard } from "@/components/content/ContentAiWizard";

export const Route = createFileRoute("/admin/content/articles/$articleId")({
  component: ContentArticleEditorPage,
});

function ContentArticleEditorPage() {
  const { articleId } = Route.useParams();
  const qc = useQueryClient();
  const article = useQuery({
    queryKey: ["admin", "content", "article", articleId],
    queryFn: () => fetchAdminContentArticle(articleId),
  });
  const siblings = useQuery({
    queryKey: ["admin", "content", "slug-locales", article.data?.slug],
    queryFn: () => fetchAdminContentSlugLocales(article.data!.slug),
    enabled: Boolean(article.data?.slug),
  });
  const revisions = useQuery({
    queryKey: ["admin", "content", "revisions", articleId],
    queryFn: () => fetchAdminContentRevisions(articleId),
  });
  const aiJobs = useQuery({
    queryKey: ["admin", "content", "ai-jobs", articleId],
    queryFn: () => fetchAdminContentAiJobs(articleId),
  });
  const aiReview = useMutation({
    mutationFn: () => postAdminContentAiReview(articleId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "content", "ai-jobs", articleId] });
      void qc.invalidateQueries({ queryKey: ["admin", "content", "article", articleId] });
      toast.success("AI tahlil saqlandi");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const [draft, setDraft] = useState<Partial<AdminContentArticle>>({});
  const [dirty, setDirty] = useState(false);

  const handleSaved = useCallback(
    (data: AdminContentArticle) => {
      setDraft(data);
      setDirty(false);
      qc.setQueryData(["admin", "content", "article", articleId], data);
      void qc.invalidateQueries({ queryKey: ["admin", "content"] });
    },
    [articleId, qc],
  );

  const { saveState, saveNow } = useArticleSaveState({
    articleId,
    serverArticle: article.data,
    draft,
    dirty,
    onSaved: handleSaved,
  });

  useEffect(() => {
    if (article.data) {
      setDraft(article.data);
      setDirty(false);
    }
  }, [article.data]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const [scheduleAt, setScheduleAt] = useState("");

  const workflow = useMutation({
    mutationFn: ({ action, extra }: { action: string; extra?: Record<string, unknown> }) =>
      postAdminContentWorkflow(articleId, action, extra),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "content", "article", articleId] });
      void qc.invalidateQueries({ queryKey: ["admin", "content", "calendar"] });
      toast.success("Workflow yangilandi");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const publish = useMutation({
    mutationFn: () => postAdminContentPublish(articleId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "content"] });
      toast.success("Nashr qilindi");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const unpublish = useMutation({
    mutationFn: () => postAdminContentUnpublish(articleId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "content"] });
      toast.success("Nashrdan olindi");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const restore = useMutation({
    mutationFn: (revisionId: string) => restoreAdminContentRevision(articleId, revisionId),
    onSuccess: (data) => {
      setDraft(data);
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ["admin", "content"] });
      toast.success("Reviziya tiklandi");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const onField = useCallback(
    <K extends keyof AdminContentArticle>(key: K, value: AdminContentArticle[K]) => {
      setDraft((d) => ({ ...d, [key]: value }));
      setDirty(true);
    },
    [],
  );

  const seo = article.data?.seo_validation;
  const previewUrl = useMemo(() => {
    const base = import.meta.env.VITE_USER_APP_ORIGIN || "https://mysaloon.uz";
    const path = article.data?.preview_path || "";
    return `${base.replace(/\/$/, "")}${path}`;
  }, [article.data?.preview_path]);

  if (article.isLoading) return <CardSkeleton className="min-h-[480px]" />;
  if (!article.data) return <p className="p-8 text-sm text-muted-foreground">Maqola topilmadi.</p>;

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link to="/admin/content/articles" className="text-sm text-muted-foreground hover:text-foreground">
            ← Maqolalar
          </Link>
          <h1 className="mt-2 font-heading text-2xl font-semibold">{draft.title}</h1>
          <p className="text-sm text-muted-foreground">
            {draft.slug} · {String(draft.locale).toUpperCase()} · rev {article.data.content_revision}
            {saveStateLabel(saveState) ? (
              <Badge variant="outline" className="ml-2">
                {saveStateLabel(saveState)}
              </Badge>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{article.data.workflow_status}</Badge>
          <Badge variant={article.data.status === "published" ? "default" : "secondary"}>
            {article.data.status}
          </Badge>
          <Button
            variant="secondary"
            size="sm"
            disabled={!dirty || saveState === "saving"}
            onClick={() => void saveNow()}
          >
            Saqlash
          </Button>
        </div>
      </div>

      {siblings.data ? (
        <div className="flex flex-wrap gap-2">
          {siblings.data.map((s) => (
            <Link
              key={s.id}
              to="/admin/content/articles/$articleId"
              params={{ articleId: s.id }}
              className={`rounded-lg border px-2 py-1 text-xs ${
                s.id === articleId ? "border-primary bg-muted" : "border-border"
              }`}
            >
              {s.locale.toUpperCase()}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Field label="Sarlavha" value={draft.title ?? ""} onChange={(v) => onField("title", v)} />
          <Field label="SEO title" value={draft.seo_title ?? ""} onChange={(v) => onField("seo_title", v)} />
          <Field
            label="Meta description"
            value={draft.meta_description ?? ""}
            onChange={(v) => onField("meta_description", v)}
          />
          <div>
            <Label className="text-xs text-muted-foreground">Excerpt</Label>
            <Textarea
              className="mt-1 min-h-[72px]"
              value={draft.excerpt ?? ""}
              onChange={(e) => onField("excerpt", e.target.value)}
            />
          </div>
          <MarkdownInsertToolbar
            onInsert={(snippet) => onField("content", `${draft.content ?? ""}\n\n${snippet}`.trim())}
          />
          <div>
            <Label className="text-xs text-muted-foreground">Kontent (Markdown)</Label>
            <Textarea
              className="mt-1 min-h-[320px] font-mono text-sm"
              value={draft.content ?? ""}
              onChange={(e) => onField("content", e.target.value)}
            />
          </div>
          <Field
            label="Cover path / URL"
            value={draft.cover_image_path ?? ""}
            onChange={(v) => onField("cover_image_path", v)}
          />
          <Field label="Cover ALT" value={draft.cover_alt ?? ""} onChange={(v) => onField("cover_alt", v)} />
          <Field label="CTA href" value={draft.conversion_cta_href ?? ""} onChange={(v) => onField("conversion_cta_href", v)} />
          <Field
            label="CTA label"
            value={draft.conversion_cta_label ?? ""}
            onChange={(v) => onField("conversion_cta_label", v)}
          />
          <Field label="Author slug" value={draft.author_slug ?? ""} onChange={(v) => onField("author_slug", v)} />
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(draft.is_featured)}
                onChange={(e) => onField("is_featured", e.target.checked)}
              />
              Tanlangan
            </label>
            <Field
              label="Homepage rank"
              value={String(draft.homepage_rank ?? 0)}
              onChange={(v) => onField("homepage_rank", Number(v) || 0)}
            />
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-heading text-sm font-semibold">Workflow</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => workflow.mutate({ action: "submit_review" })}>
                Tekshiruvga
              </Button>
              <Button size="sm" variant="outline" onClick={() => workflow.mutate({ action: "approve" })}>
                Tasdiqlash
              </Button>
              <Button size="sm" variant="outline" onClick={() => workflow.mutate({ action: "reject" })}>
                Rad etish
              </Button>
              <Button size="sm" variant="outline" onClick={() => workflow.mutate({ action: "archive" })}>
                Arxiv
              </Button>
            </div>
            <div className="mt-4 space-y-2 border-t border-border pt-3">
              <Label className="text-xs text-muted-foreground">Nashr jadvali (tasdiqlangan maqola)</Label>
              <Input
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!scheduleAt || workflow.isPending}
                  onClick={() =>
                    workflow.mutate({
                      action: "schedule",
                      extra: { scheduled_publish_at: new Date(scheduleAt).toISOString() },
                    })
                  }
                >
                  Jadvalga qo&apos;yish
                </Button>
                {article.data.workflow_status === "scheduled" ? (
                  <Button size="sm" variant="outline" onClick={() => workflow.mutate({ action: "cancel_schedule" })}>
                    Jadvalni bekor qilish
                  </Button>
                ) : null}
              </div>
              {article.data.scheduled_publish_at ? (
                <p className="text-xs text-muted-foreground">
                  Reja: {new Date(article.data.scheduled_publish_at).toLocaleString()}
                </p>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" disabled={publish.isPending}>
                    Nashr
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Nashr qilish</AlertDialogTitle>
                    <AlertDialogDescription>
                      Maqola tasdiqlangan bo&apos;lishi va SEO xatolar bo&apos;lmasligi kerak. AI mustaqil nashr qilmaydi.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Bekor</AlertDialogCancel>
                    <AlertDialogAction asChild>
                      <Button size="sm" onClick={() => publish.mutate()}>
                        Nashr qilish
                      </Button>
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button size="sm" variant="destructive" onClick={() => unpublish.mutate()}>
                Nashrdan olish
              </Button>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-heading text-sm font-semibold">Content AI</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Generatsiya faqat serverda. Nashr va to&apos;lovli provayder owner tasdigisiz yoqilmaydi.
            </p>
            <div className="mt-3">
              <ContentAiWizard
                articleId={articleId}
                onApplied={() => {
                  void article.refetch();
                  void qc.invalidateQueries({ queryKey: ["admin", "content", "article", articleId] });
                }}
              />
            </div>
            {article.data.pending_public_changes ? (
              <p className="mt-2 text-xs text-amber-600">
                Nashr qilingan versiyada kutilmagan o&apos;zgarishlar bor — qayta tasdiqlang.
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-heading text-sm font-semibold">SEO tekshiruv</h2>
            {seo ? (
              <div className="mt-2 space-y-2">
                <p className="text-xs text-muted-foreground">
                  {seo.errors} xato · {seo.warnings} ogohlantirish
                </p>
                <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
                  {seo.checks
                    .filter((c) => c.kind !== "not_checked")
                    .map((c) => (
                      <li key={c.code} className={c.kind === "error" ? "text-destructive" : "text-muted-foreground"}>
                        [{c.kind}] {c.message}
                      </li>
                    ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-heading text-sm font-semibold">Ko&apos;rinish</h2>
            <p className="mt-2 break-all text-xs text-muted-foreground">{previewUrl}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" asChild>
                <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                  Desktop preview
                </a>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(previewUrl, "_blank", "width=390,height=844")}
              >
                Mobile preview
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Draft public preview production&apos;da o&apos;chirilgan. Faqat nashr qilingan ko&apos;rinish.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-heading text-sm font-semibold">Reviziyalar</h2>
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
              {(revisions.data ?? []).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2">
                  <span>
                    #{r.revision_number} — {r.summary}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => restore.mutate(r.id)}>
                    Tiklash
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input className="mt-1" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}