import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentArticles } from "@/lib/admin-api";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin/content/translations/")({
  component: ContentTranslationsIndex,
});

function ContentTranslationsIndex() {
  const list = useQuery({
    queryKey: ["admin", "content", "articles", "translation-index"],
    queryFn: () => fetchAdminContentArticles({ page: 1 }),
  });

  if (list.isLoading) return <CardSkeleton className="h-48" />;

  const needsWork = (list.data?.results ?? []).filter((g) => g.missing_locales.length > 0);

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-semibold">Tarjima studiyasi</h1>
      <p className="text-sm text-muted-foreground">
        Har bir mavzu uchun UZ / RU / EN yonma-yon.{" "}
        <Link to="/admin/content/translation-memory" className="text-primary hover:underline">
          Translation Memory
        </Link>
        {" · "}
        <Link to="/admin/content/glossary" className="text-primary hover:underline">
          Glossary
        </Link>
      </p>
      <ul className="space-y-3">
        {needsWork.map((g) => (
          <li key={g.slug} className="rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{g.title_primary}</span>
              <div className="flex gap-1">
                {g.missing_locales.map((loc) => (
                  <Badge key={loc} variant="destructive">
                    {loc.toUpperCase()} yo&apos;q
                  </Badge>
                ))}
              </div>
              <Link
                to="/admin/content/translations/$slug"
                params={{ slug: g.slug }}
                className="text-sm text-primary hover:underline"
              >
                Ochish
              </Link>
            </div>
          </li>
        ))}
        {!needsWork.length ? (
          <p className="text-sm text-muted-foreground">Barcha mavzularda 3 locale mavjud yoki maqola yo&apos;q.</p>
        ) : null}
      </ul>
    </div>
  );
}