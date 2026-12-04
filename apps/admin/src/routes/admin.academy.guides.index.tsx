import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Search } from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import { TableSkeleton } from "@/components/admin/Skeletons";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { fetchProductGuidesAdminList } from "@/lib/product-guides-api";

export const Route = createFileRoute("/admin/academy/guides/")({
  component: AdminGuideManagementPage,
});

type GuideRow = {
  id?: string;
  stable_id: string;
  audience: string;
  status: string;
  completions?: number;
  route_patterns?: string[];
};

function AdminGuideManagementPage() {
  const [q, setQ] = useState("");

  const list = useQuery({
    queryKey: ["admin", "product-guides"],
    queryFn: fetchProductGuidesAdminList,
  });

  const rows = (list.data?.guides ?? []) as GuideRow[];

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter(
      (r) =>
        r.stable_id.toLowerCase().includes(needle) ||
        r.audience.toLowerCase().includes(needle) ||
        String(r.status).toLowerCase().includes(needle),
    );
  }, [q, rows]);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Guide boshqaruvi</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {rows.length} ta guide (seed + qo&apos;lda). Spotlight targetlar inventory seed orqali boshqariladi.
          </p>
        </div>
        <Button asChild>
          <Link to="/admin/academy/guides/editor">Yangi / tahrirlash</Link>
        </Button>
      </header>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="stable_id, audience yoki status..."
        />
      </div>

      <div className="bg-card rounded-2xl border border-border shadow-card overflow-hidden">
        {list.isLoading ? (
          <TableSkeleton rows={8} cols={5} />
        ) : list.isError ? (
          <EmptyState
            title="Guide ro'yxati yuklanmadi"
            description="API va admin huquqlarini tekshiring (content.edit yoki content.super)."
          />
        ) : !filtered.length ? (
          <EmptyState
            title="Guide topilmadi"
            description={q ? "Qidiruv natijasi bo'sh." : "seed_route_guides ishga tushirilganligini tekshiring."}
            icon={BookOpen}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm text-left">
              <thead className="bg-muted/40 border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">stable_id</th>
                  <th className="px-4 py-3 font-medium">audience</th>
                  <th className="px-4 py-3 font-medium">status</th>
                  <th className="px-4 py-3 font-medium">completions</th>
                  <th className="px-4 py-3 font-medium">route</th>
                  <th className="px-4 py-3 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((row) => (
                  <tr key={row.stable_id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono text-xs">{row.stable_id}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{row.audience}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status === "published" ? "active" : "pending"} />
                    </td>
                    <td className="px-4 py-3 tabular-nums">{Number(row.completions ?? 0)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate">
                      {row.route_patterns?.[0] ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link to="/admin/academy/guides/editor" search={{ stableId: row.stable_id }}>
                          Tahrirlash
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}