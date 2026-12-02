import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Package, Search } from "lucide-react";
import { fetchAdminHairAdvisorProducts } from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { EmptyState } from "@/components/admin/EmptyState";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/parvarish/catalog")({
  component: HairAdvisorCatalogPage,
});

const QUALITY_LABEL: Record<string, string> = {
  verified: "Tekshirilgan",
  unverified: "Tekshirilmagan",
  partial: "Qisman",
  external: "Tashqi",
};

function HairAdvisorCatalogPage() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [quality, setQuality] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const list = useQuery({
    queryKey: ["admin", "hair-advisor", "products", debounced, quality, page],
    queryFn: () =>
      fetchAdminHairAdvisorProducts({
        q: debounced || undefined,
        data_quality_status: quality === "all" ? undefined : quality,
        page,
        page_size: pageSize,
      }),
  });

  const totalPages = Math.max(1, Math.ceil((list.data?.count ?? 0) / pageSize));

  return (
    <AdminSectionCard
      title="Hair Advisor katalogi"
      description="Tekshirilgan mahsulotlar, shtrix-kod va INCI — barchasi backenddan."
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nom, brend, shtrix-kod..."
            className="pl-9"
          />
        </div>
        <Select value={quality} onValueChange={(v) => { setQuality(v); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Sifat" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha</SelectItem>
            <SelectItem value="verified">Tekshirilgan</SelectItem>
            <SelectItem value="unverified">Tekshirilmagan</SelectItem>
            <SelectItem value="partial">Qisman</SelectItem>
            <SelectItem value="external">Tashqi</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <AdminQueryBoundary
        isLoading={list.isLoading}
        isError={list.isError}
        error={list.error}
        onRetry={() => void list.refetch()}
      >
        {!list.data || list.data.results.length === 0 ? (
          <EmptyState title="Mahsulot topilmadi" description="Filtr yoki qidiruvni o'zgartiring." icon={Package} />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mahsulot</TableHead>
                <TableHead>Shtrix</TableHead>
                <TableHead>Sifat</TableHead>
                <TableHead className="text-right">Ingredientlar</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.results.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="font-medium">{row.name}</div>
                    <div className="text-xs text-muted-foreground">{row.brand || "—"}</div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{row.barcode || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={row.data_quality_status === "verified" ? "default" : "secondary"}>
                      {QUALITY_LABEL[row.data_quality_status] || row.data_quality_status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{row.ingredient_count}</TableCell>
                  <TableCell className="text-right">
                    <Link
                      to="/admin/parvarish/catalog/$productId"
                      params={{ productId: String(row.id) }}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      Batafsil
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        )}

      {list.data && list.data.results.length > 0 ? (
      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Jami {list.data.count} · {page}/{totalPages}
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}