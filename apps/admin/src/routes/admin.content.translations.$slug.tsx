import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAdminContentSlugLocales, postAdminContentAiJob } from "@/lib/admin-api";
import { toast } from "sonner";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/content/translations/$slug")({
  component: ContentTranslationStudioPage,
});

function TranslateAiButton({
  articleId,
  targetLocale,
  onDone,
}: {
  articleId: string;
  targetLocale: string;
  onDone: () => void;
}) {
  const translate = useMutation({
    mutationFn: () =>
      postAdminContentAiJob(articleId, "translate", { target_locale: targetLocale }),
    onSuccess: () => {
      toast.success("AI tarjima job yaratildi — maqolada qo'llashdan oldin tekshiring.");
      onDone();
    },
    onError: () => toast.error("AI tarjima mavjud emas yoki provayder ulanmagan."),
  });
  return (
    <Button size="sm" variant="outline" disabled={translate.isPending} onClick={() => translate.mutate()}>
      AI tarjima (job)
    </Button>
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

  return (
    <div className="space-y-4">
      <Link to="/admin/content/translations" className="text-sm text-muted-foreground hover:text-foreground">
        ← Tarjimalar
      </Link>
      <h1 className="font-heading text-2xl font-semibold">{slug}</h1>
      <p className="text-sm text-muted-foreground">
        Locale versiyalarini mustaqil tasdiqlang. AI avtomatik ustiga yozmaydi (P1).
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        {rows.map((row) => (
          <article key={row.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <Badge>{row.locale.toUpperCase()}</Badge>
              <Badge variant="outline">{row.workflow_status}</Badge>
            </div>
            <h2 className="mt-3 font-heading text-lg font-semibold">{row.title}</h2>
            <p className="mt-2 line-clamp-4 text-sm text-muted-foreground">{row.excerpt}</p>
            <p className="mt-2 text-xs text-muted-foreground">Meta: {row.meta_description}</p>
            <div className="mt-4 flex flex-col gap-2">
              <Button asChild size="sm" className="w-full" variant="secondary">
                <Link to="/admin/content/articles/$articleId" params={{ articleId: row.id }}>
                  Tahrirlash
                </Link>
              </Button>
              <TranslateAiButton
                articleId={row.id}
                targetLocale={row.locale}
                onDone={() => void qc.invalidateQueries({ queryKey: ["admin", "content", "translation", slug] })}
              />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}