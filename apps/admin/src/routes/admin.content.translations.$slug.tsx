import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminContentSlugLocales,
  postAdminContentAiJob,
  type AdminContentArticle,
} from "@/lib/admin-api";
import { toast } from "sonner";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/content/translations/$slug")({
  component: ContentTranslationStudioPage,
});

const PRIMARY = "uz";

function LocaleColumn({
  row,
  baseline,
  articleId,
  onDone,
}: {
  row: AdminContentArticle | undefined;
  baseline: AdminContentArticle | undefined;
  articleId: string | null;
  onDone: () => void;
}) {
  const translate = useMutation({
    mutationFn: () =>
      postAdminContentAiJob(articleId!, "translate", { target_locale: row?.locale }),
    onSuccess: () => {
      toast.success("AI tarjima job yaratildi");
      onDone();
    },
    onError: () => toast.error("AI tarjima muvaffaqiyatsiz"),
  });

  if (!row) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        Locale mavjud emas
      </div>
    );
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <Badge>{row.locale.toUpperCase()}</Badge>
        <Badge variant="outline">{row.workflow_status}</Badge>
      </div>
      <h2 className="mt-3 font-heading text-lg font-semibold">{row.title}</h2>
      <p className="mt-2 max-h-48 overflow-auto text-sm whitespace-pre-wrap">{row.content?.slice(0, 1200) || row.excerpt}</p>
      {baseline && row.locale !== baseline.locale ? (
        <details className="mt-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer">Manba ({baseline.locale}) bilan solishtirish</summary>
          <p className="mt-2 whitespace-pre-wrap">{baseline.title}</p>
        </details>
      ) : null}
      <div className="mt-4 flex flex-col gap-2">
        <Button asChild size="sm" variant="secondary">
          <Link to="/admin/content/articles/$articleId" params={{ articleId: row.id }}>
            Tahrirlash
          </Link>
        </Button>
        {articleId ? (
          <Button size="sm" variant="outline" disabled={translate.isPending} onClick={() => translate.mutate()}>
            AI tarjima (job)
          </Button>
        ) : null}
      </div>
    </article>
  );
}

function ContentTranslationStudioPage() {
  const { slug } = Route.useParams();
  const qc = useQueryClient();
  const locales = useQuery({
    queryKey: ["admin", "content", "translation", slug],
    queryFn: () => fetchAdminContentSlugLocales(slug),
  });

  if (locales.isLoading) return <CardSkeleton className="h-64" />;

  const rows = locales.data ?? [];
  const byLocale = Object.fromEntries(rows.map((r) => [r.locale, r]));
  const baseline = byLocale[PRIMARY] ?? rows[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/admin/content/translations" className="text-sm text-muted-foreground hover:text-foreground">
          ← Tarjimalar
        </Link>
        <Link to="/admin/content/translation-memory" className="text-sm text-primary hover:underline">
          Translation Memory
        </Link>
        <Link to="/admin/content/glossary" className="text-sm text-primary hover:underline">
          Glossary
        </Link>
      </div>
      <h1 className="font-heading text-2xl font-semibold">{slug}</h1>
      <p className="text-sm text-muted-foreground">
        UZ / RU / EN yonma-yon. AI natijani avtomatik nashr qilmaydi.
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        {["uz", "ru", "en"].map((loc) => (
          <LocaleColumn
            key={loc}
            row={byLocale[loc]}
            baseline={baseline}
            articleId={byLocale[loc]?.id ?? null}
            onDone={() => void qc.invalidateQueries({ queryKey: ["admin", "content", "translation", slug] })}
          />
        ))}
      </div>
    </div>
  );
}