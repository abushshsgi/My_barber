import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FlaskConical, Search } from "lucide-react";
import {
  fetchAdminHairAdvisorIngredient,
  fetchAdminHairAdvisorIngredients,
  patchAdminHairAdvisorIngredient,
} from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/parvarish/ingredients")({
  component: HairAdvisorIngredientsPage,
});

function HairAdvisorIngredientsPage() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const pageSize = 30;
  const qc = useQueryClient();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const list = useQuery({
    queryKey: ["admin", "hair-advisor", "ingredients", debounced, page],
    queryFn: () =>
      fetchAdminHairAdvisorIngredients({ q: debounced || undefined, page, page_size: pageSize }),
  });

  const detail = useQuery({
    queryKey: ["admin", "hair-advisor", "ingredient", selectedId],
    queryFn: () => fetchAdminHairAdvisorIngredient(selectedId!),
    enabled: selectedId != null,
  });

  const [synDraft, setSynDraft] = useState("");
  const [multiDraft, setMultiDraft] = useState("");

  useEffect(() => {
    if (!detail.data) return;
    setSynDraft((detail.data.synonyms || []).join(", "));
    setMultiDraft(JSON.stringify(detail.data.multilingual_names || {}, null, 2));
  }, [detail.data]);

  const save = useMutation({
    mutationFn: () => {
      let multilingual: Record<string, string> | undefined;
      try {
        multilingual = JSON.parse(multiDraft);
      } catch {
        multilingual = undefined;
      }
      return patchAdminHairAdvisorIngredient(selectedId!, {
        synonyms: synDraft
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        multilingual_names: multilingual,
        mark_verified: true,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "hair-advisor", "ingredient", selectedId] });
      void qc.invalidateQueries({ queryKey: ["admin", "hair-advisor", "ingredients"] });
    },
  });

  if (list.isLoading) return <CardSkeleton className="h-72" />;

  const totalPages = list.data ? Math.max(1, Math.ceil(list.data.count / pageSize)) : 1;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <div>
          <h1 className="font-heading text-xl font-semibold">Ingredient bazasi</h1>
          <p className="mt-1 text-sm text-muted-foreground">INCI, sinonimlar va ko&apos;p tilli nomlar.</p>
        </div>
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="INCI qidiruv..." className="pl-9" />
        </div>
        {!list.data?.results.length ? (
          <EmptyState title="Ingredient yo'q" icon={FlaskConical} />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>INCI</TableHead>
                  <TableHead>Sifat</TableHead>
                  <TableHead className="text-right">Sinonimlar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.results.map((row) => (
                  <TableRow
                    key={row.id}
                    className={selectedId === row.id ? "bg-muted/50" : "cursor-pointer"}
                    onClick={() => setSelectedId(row.id)}
                  >
                    <TableCell className="font-medium">{row.inci_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{row.data_quality_status}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.synonyms?.length ?? 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {list.data?.count ?? 0} ta · {page}/{totalPages}
          </span>
          <div className="flex gap-1">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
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
      </div>

      <aside className="rounded-2xl border border-border bg-card p-4">
        {!selectedId ? (
          <p className="text-sm text-muted-foreground">Tahrirlash uchun ingredient tanlang.</p>
        ) : detail.isLoading ? (
          <CardSkeleton className="h-48" />
        ) : !detail.data ? (
          <EmptyState title="Yuklanmadi" />
        ) : (
          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold">{detail.data.inci_name}</h2>
            <p className="text-xs text-muted-foreground">{detail.data.normalized_name}</p>
            <label className="text-xs font-medium">Sinonimlar</label>
            <Textarea value={synDraft} onChange={(e) => setSynDraft(e.target.value)} rows={3} className="text-xs" />
            <label className="text-xs font-medium">Ko&apos;p tilli (JSON)</label>
            <Textarea value={multiDraft} onChange={(e) => setMultiDraft(e.target.value)} rows={4} className="font-mono text-xs" />
            <div className="text-xs text-muted-foreground">
              Funksiyalar: {(detail.data.ingredient_functions || []).join(", ") || "—"}
            </div>
            {detail.data.evidence?.length ? (
              <div className="text-xs">
                <span className="font-medium">Dalillar:</span> {detail.data.evidence.length}
              </div>
            ) : null}
            <Button type="button" size="sm" disabled={save.isPending} onClick={() => save.mutate()}>
              Saqlash va manbani tasdiqlash
            </Button>
          </div>
        )}
      </aside>
    </div>
  );
}