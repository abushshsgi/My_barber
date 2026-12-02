import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { QrCode, RefreshCw } from "lucide-react";
import { useState } from "react";
import { formatAdminUzs } from "@/lib/admin-analytics";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiJson } from "@/lib/api";

export const Route = createFileRoute("/admin/finance/qr-payments")({
  component: AdminQrPaymentsPage,
});

type Row = {
  id: string;
  amount: string;
  note: string;
  status: string;
  barber_id: number;
  barber_name: string;
  payer_id: number;
  payer_name: string;
  created_at: string;
};

type ListResponse = {
  total_volume: string;
  total_count: number;
  results: Row[];
};

function AdminQrPaymentsPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");

  const listQ = useQuery({
    queryKey: ["admin", "qr-payments", q, status],
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (status) sp.set("status", status);
      sp.set("page_size", "100");
      return apiJson<ListResponse>(`/api/v1/admin/finance/qr-payments/?${sp}`);
    },
  });

  const rows = listQ.data?.results ?? [];

  return (
    <AdminSectionCard
      title="QR to'lovlar"
      description="Mijozlar sartaroshlarga QR orqali qilgan to'lovlar — moliyaviy yaxlitlik uchun faqat o'qish."
      action={
        <Button type="button" variant="outline" size="sm" onClick={() => void listQ.refetch()}>
          <RefreshCw className="size-3.5" /> Yangilash
        </Button>
      }
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-muted/20 p-4">
          <p className="text-[11px] font-semibold text-muted-foreground">Jami hajm</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {formatAdminUzs(Number(listQ.data?.total_volume ?? 0))}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-muted/20 p-4">
          <p className="text-[11px] font-semibold text-muted-foreground">To'lovlar soni</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{listQ.data?.total_count ?? 0}</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Qidiruv: sartarosh, mijoz, ID…"
          className="min-w-[220px] flex-1"
        />
        <Select
          value={status || "all"}
          onValueChange={(v) => setStatus(v === "all" ? "" : v)}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha status</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="refunded">Refunded</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <AdminQueryBoundary
        isLoading={listQ.isLoading}
        isError={listQ.isError}
        error={listQ.error}
        onRetry={() => void listQ.refetch()}
      >
        <StageTable rows={rows} />
      </AdminQueryBoundary>

      <p className="mt-4 text-xs text-muted-foreground">
        Ledger qidiruv:{" "}
        <Link to="/admin/ledger" className="font-semibold underline underline-offset-2">
          /admin/ledger
        </Link>
      </p>
    </AdminSectionCard>
  );
}

function StageTable({ rows }: { rows: Row[] }) {
  if (rows.length === 0) {
    return (
      <motionless className="rounded-2xl border border-border py-10 text-center text-muted-foreground">
        <QrCode className="mx-auto mb-2 size-8 opacity-40" />
        QR to&apos;lovlar yo&apos;q
      </motionless>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-2.5 font-semibold">Vaqt</th>
            <th className="px-3 py-2.5 font-semibold">Mijoz</th>
            <th className="px-3 py-2.5 font-semibold">Sartarosh</th>
            <th className="px-3 py-2.5 font-semibold">Summa</th>
            <th className="px-3 py-2.5 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-border/70">
              <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">
                {new Date(r.created_at).toLocaleString("uz-UZ")}
              </td>
              <td className="px-3 py-2.5">
                <p className="font-semibold">{r.payer_name}</p>
                <p className="text-[10px] text-muted-foreground">#{r.payer_id}</p>
              </td>
              <td className="px-3 py-2.5">
                <p className="font-semibold">{r.barber_name}</p>
                <p className="text-[10px] text-muted-foreground">#{r.barber_id}</p>
              </td>
              <td className="px-3 py-2.5 font-bold tabular-nums">{formatAdminUzs(Number(r.amount))}</td>
              <td className="px-3 py-2.5 text-xs font-semibold">{r.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}