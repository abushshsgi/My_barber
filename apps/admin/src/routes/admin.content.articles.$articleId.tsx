import { Link, createFileRoute } from "@tanstack/react-router";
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
      toast.success("AI tahlil saqlandi (mock)");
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

  const workflow = useMutation({
    mutationFn: (action: string) => postAdminContentWorkflow(articleId, action),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "content", "article", articleId] });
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
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-heading text-sm font-semibold">Workflow</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => workflow.mutate("submit_review")}>
                Tekshiruvga
              </Button>
              <Button size="sm" variant="outline" onClick={() => workflow.mutate("approve")}>
                Tasdiqlash
              </Button>
              <Button size="sm" variant="outline" onClick={() => workflow.mutate("reject")}>
                Rad etish
              </Button>
              <Button size="sm" variant="outline" onClick={() => workflow.mutate("archive")}>
                Arxiv
              </Button>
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
            <h2 className="font-heading text-sm font-semibold">AI tahrir (mock)</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Maslahat xarakteri. Faktlarni mustaqil tekshiring. To&apos;lovli provider o&apos;chirilgan.
            </p>
            <Button
              size="sm"
              className="mt-2"
              variant="secondary"
              disabled={aiReview.isPending}
              onClick={() => aiReview.mutate()}
            >
              AI tahlil
            </Button>
            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs">
              {(aiJobs.data?.[0]?.review_issues ?? []).map((issue) => (
                <li key={issue.id} className="text-muted-foreground">
                  [{issue.severity}] {issue.explanation}
                </li>
              ))}
            </ul>
            {aiJobs.data?.[0]?.is_stale ? (
              <p className="mt-2 text-xs text-amber-600">Eskirgan tahlil — qayta ishga tushiring.</p>
            ) : null}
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
            <p className="mt-1 text-xs text-muted-foreground">
              Draft public preview production&apos;da o&apos;chirilgan. Admin preview API ishlatiladi.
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