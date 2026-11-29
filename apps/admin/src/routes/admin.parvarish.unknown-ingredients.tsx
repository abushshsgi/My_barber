import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminHairAdvisorIngredients,
  fetchAdminHairAdvisorUnknownIngredients,
  resolveAdminHairAdvisorUnknownIngredient,
} from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/admin/Skeletons";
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

export const Route = createFileRoute("/admin/parvarish/unknown-ingredients")({
  component: UnknownIngredientsPage,
});

function UnknownIngredientsPage() {
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const [ingSearch, setIngSearch] = useState("");
  const [linkMap, setLinkMap] = useState<Record<number, string>>({});
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: ["admin", "hair-advisor", "unknown", status, page],
    queryFn: () => fetchAdminHairAdvisorUnknownIngredients({ status, page, page_size: 40 }),
  });

  const ingredientLookup = useQuery({
    queryKey: ["admin", "hair-advisor", "ingredient-lookup", ingSearch],
    queryFn: () => fetchAdminHairAdvisorIngredients({ q: ingSearch, page_size: 8 }),
    enabled: ingSearch.trim().length >= 2,
  });

  const resolve = useMutation({
    mutationFn: (body: Parameters<typeof resolveAdminHairAdvisorUnknownIngredient>[0]) =>
      resolveAdminHairAdvisorUnknownIngredient(body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "hair-advisor", "unknown"] }),
  });

  if (list.isLoading) return <CardSkeleton className="h-72" />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-xl font-semibold">Noma&apos;lum ingredientlar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tahlildan kelgan tokenlar — mavjud ingredientga bog&apos;lash yoki sinonim qo&apos;shish.
        </p>
      </div>

      <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
        <SelectTrigger className="w-[200px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="open">Ochiq</SelectItem>
          <SelectItem value="linked">Bog&apos;langan</SelectItem>
          <SelectItem value="dismissed">Rad etilgan</SelectItem>
          <SelectItem value="all">Barcha</SelectItem>
        </SelectContent>
      </Select>

      {!list.data?.results.length ? (
        <EmptyState title="Navbat bo'sh" description="Hozircha noma'lum token yo'q." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Token</TableHead>
                <TableHead className="text-right">Soni</TableHead>
                <TableHead>Holat</TableHead>
                <TableHead>Mahsulot namunalari</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.results.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.raw_token}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.occurrence_count}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{row.status}</Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.sample_products.length
                      ? row.sample_products.map((p) => (
                          <Link
                            key={p.id}
                            to="/admin/parvarish/catalog/$productId"
                            params={{ productId: String(p.id) }}
                            className="mr-2 text-primary hover:underline"
                          >
                            {p.name}
                          </Link>
                        ))
                      : "—"}
                  </TableCell>
                  <TableCell className="min-w-[220px] space-y-1">
                    <Input
                      placeholder="Ingredient ID"
                      value={linkMap[row.id] ?? ""}
                      onChange={(e) => setLinkMap((m) => ({ ...m, [row.id]: e.target.value }))}
                      className="h-8 text-xs"
                    />
                    <motionRowActions
                      rowId={row.id}
                      ingredientId={Number(linkMap[row.id])}
                      pending={resolve.isPending}
                      onAlias={() =>
                        resolve.mutate({
                          occurrence_id: row.id,
                          ingredient_id: Number(linkMap[row.id]),
                          action: "alias",
                        })
                      }
                      onLink={() =>
                        resolve.mutate({
                          occurrence_id: row.id,
                          ingredient_id: Number(linkMap[row.id]),
                          action: "link",
                        })
                      }
                      onDismiss={() => resolve.mutate({ occurrence_id: row.id, action: "dismiss" })}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <motionLookupPanel ingSearch={ingSearch} setIngSearch={setIngSearch} lookup={ingredientLookup.data?.results} />
    </div>
  );
}

function motionRowActions(props: {
  rowId: number;
  ingredientId: number;
  pending: boolean;
  onAlias: () => void;
  onLink: () => void;
  onDismiss: () => void;
}) {
  const valid = Number.isFinite(props.ingredientId) && props.ingredientId > 0;
  return (
    <div className="flex flex-wrap gap-1">
      <Button type="button" size="sm" variant="secondary" disabled={!valid || props.pending} onClick={props.onAlias}>
        Sinonim
      </Button>
      <Button type="button" size="sm" disabled={!valid || props.pending} onClick={props.onLink}>
        Bog&apos;lash
      </Button>
      <Button type="button" size="sm" variant="outline" disabled={props.pending} onClick={props.onDismiss}>
        Rad
      </Button>
    </div>
  );
}

function motionLookupPanel(props: {
  ingSearch: string;
  setIngSearch: (v: string) => void;
  lookup?: Array<{ id: number; inci_name: string }>;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border p-3">
      <p className="text-xs font-medium">Ingredient qidiruv (ID olish uchun)</p>
      <Input
        value={props.ingSearch}
        onChange={(e) => props.setIngSearch(e.target.value)}
        placeholder="INCI..."
        className="mt-2 max-w-sm"
      />
      {props.lookup?.length ? (
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {props.lookup.map((i) => (
            <li key={i.id}>
              #{i.id} — {i.inci_name}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}