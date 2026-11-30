import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentSlugLocales } from "@/lib/admin-api";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/content/translations/$slug")({
  component: ContentTranslationStudioPage,
});

function ContentTranslationStudioPage() {
  const { slug } = Route.useParams();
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
            <Button asChild size="sm" className="mt-4 w-full" variant="secondary">
              <Link to="/admin/content/articles/$articleId" params={{ articleId: row.id }}>
                Tahrirlash
              </Link>
            </Button>
          </article>
        ))}
      </div>
    </div>
  );
}