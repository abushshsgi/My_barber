import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { fetchAdminContentArticles } from "@/lib/admin-api";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/content/articles/")({
  component: ContentArticlesPage,
});

const LOCALE_ORDER = ["uz", "ru", "en"] as const;

function ContentArticlesPage() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["admin", "content", "articles", debounced, page],
    queryFn: () => fetchAdminContentArticles({ search: debounced || undefined, page }),
  });

  const onSearch = () => {
    setDebounced(search.trim());
    setPage(1);
  };

  const groups = query.data?.results ?? [];
  const totalPages = useMemo(() => {
    if (!query.data) return 1;
    return Math.max(1, Math.ceil(query.data.count / query.data.page_size));
  }, [query.data]);

  return (
    <AdminSectionCard
      title="Maqolalar kutubxonasi"
      description="Mavzular slug bo'yicha guruhlangan (3 locale alohida qator emas)."
    >
      <div className="mb-4 flex w-full max-w-md gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onSearch()}
          placeholder="Qidiruv: sarlavha yoki slug"
        />
        <Button type="button" variant="secondary" onClick={onSearch}>
          <Search className="size-4" />
        </Button>
      </div>

      <AdminQueryBoundary
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
      >
        {!groups.length ? (
          <EmptyState title="Maqola topilmadi" description="Filtr yoki qidiruvni o'zgartiring." />
        ) : (
          <motionless className="overflow-hidden rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sarlavha</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Kategoriya</TableHead>
                <TableHead>Tillar</TableHead>
                <TableHead>SEO</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((g) => (
                <TableRow key={g.slug}>
                  <TableCell className="max-w-[240px] font-medium">{g.title_primary}</TableCell>
                  <TableCell className="text-muted-foreground">{g.slug}</TableCell>
                  <TableCell>{g.category || "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {LOCALE_ORDER.map((loc) => {
                        const cell = g.locales[loc];
                        if (!cell) {
                          return (
                            <Badge key={loc} variant="outline" className="opacity-50">
                              {loc.toUpperCase()} —
                            </Badge>
                          );
                        }
                        return (
                          <Badge
                            key={loc}
                            variant={cell.status === "published" ? "default" : "secondary"}
                          >
                            {loc.toUpperCase()} · {cell.workflow_status}
                          </Badge>
                        );
                      })}
                    </div>
                  </TableCell>
                  <TableCell>
                    {g.seo_errors ? (
                      <Badge variant="destructive">{g.seo_errors} xato</Badge>
                    ) : g.seo_warnings ? (
                      <Badge variant="outline">{g.seo_warnings} ogohl.</Badge>
                    ) : (
                      <Badge variant="outline">OK</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {LOCALE_ORDER.map((loc) => {
                        const cell = g.locales[loc];
                        if (!cell) return null;
                        return (
                          <Link
                            key={loc}
                            to="/admin/content/articles/$articleId"
                            params={{ articleId: cell.id }}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            {loc}
                          </Link>
                        );
                      })}
                      <Link
                        to="/admin/content/translations/$slug"
                        params={{ slug: g.slug }}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Tarjima
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </motionless>
        )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Oldingi
          </Button>
          <span className="text-sm text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Keyingi
          </Button>
        </div>
      ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}