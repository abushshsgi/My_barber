import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminHairAdvisorProduct,
  patchAdminHairAdvisorProduct,
} from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";

export const Route = createFileRoute("/admin/parvarish/catalog/$productId")({
  component: HairAdvisorProductDetailPage,
});

function HairAdvisorProductDetailPage() {
  const { productId } = Route.useParams();
  const id = Number(productId);
  const qc = useQueryClient();
  const detail = useQuery({
    queryKey: ["admin", "hair-advisor", "product", id],
    queryFn: () => fetchAdminHairAdvisorProduct(id),
    enabled: Number.isFinite(id),
  });
  const [inciDraft, setInciDraft] = useState("");

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => patchAdminHairAdvisorProduct(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "hair-advisor", "product", id] });
      void qc.invalidateQueries({ queryKey: ["admin", "hair-advisor", "products"] });
    },
  });

  if (detail.isLoading) return <CardSkeleton className="h-96" />;
  if (!detail.data?.product) {
    return <EmptyState title="Mahsulot topilmadi" description="ID noto'g'ri yoki o'chirilgan." />;
  }

  const p = detail.data.product;
  const listText = inciDraft || p.ingredient_list_raw || p.ingredient_list_normalized.join(", ");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/admin/parvarish/catalog" className="text-xs text-primary hover:underline">
            ← Katalog
          </Link>
          <h1 className="mt-2 font-heading text-xl font-semibold">
            {p.brand} {p.name}
          </h1>
          <p className="text-sm text-muted-foreground">ID {p.id} · Care #{p.care_product_id ?? "—"}</p>
        </div>
        <Badge>{p.data_quality_status}</Badge>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2 text-sm">
        <div>
          <dt className="text-muted-foreground">Shtrix-kod</dt>
          <dd className="font-mono">{p.barcode || "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Formula</dt>
          <dd>{p.formula_version || "—"}</dd>
        </div>
      </dl>

      <section className="space-y-2">
        <h2 className="font-heading text-sm font-semibold">INCI (tuzatish)</h2>
        <Textarea
          value={listText}
          onChange={(e) => setInciDraft(e.target.value)}
          rows={6}
          className="font-mono text-xs"
        />
        <p className="text-xs text-muted-foreground">
          O&apos;zgarishlar PATCH orqali saqlanadi va audit jurnalga yoziladi.
        </p>
        <Button
          type="button"
          disabled={save.isPending}
          onClick={() =>
            save.mutate({
              ingredient_list_raw: listText,
              ingredient_list_normalized: listText
                .split(/[,;\n]+/)
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
        >
          INCI saqlash
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={save.isPending}
          onClick={() => save.mutate({ mark_verified: true })}
        >
          Tekshirilgan deb belgilash
        </Button>
      </section>

      <section className="space-y-2">
        <h2 className="font-heading text-sm font-semibold">Manbalar</h2>
        {p.sources.length === 0 ? (
          <p className="text-sm text-muted-foreground">Manba yozuvlari yo&apos;q.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {p.sources.map((s) => (
              <li key={s.id}>
                <span className="font-medium">{s.source_type}</span>
                <span className="text-muted-foreground"> · {s.external_id || "—"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-heading text-sm font-semibold">Audit</h2>
        {p.audit_history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Hali audit yo&apos;q.</p>
        ) : (
          <ul className="space-y-1 text-xs text-muted-foreground">
            {p.audit_history.map((row, i) => (
              <li key={`${row.action}-${i}`}>
                {row.action} · {row.created_at ? new Date(row.created_at).toLocaleString("uz-UZ") : "—"}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        Kengaytirilgan tekshiruv jarayoni:{" "}
        <Link to="/admin/parvarish/verification" className="text-primary hover:underline">
          Tekshiruv markazi
        </Link>
      </p>
    </div>
  );
}