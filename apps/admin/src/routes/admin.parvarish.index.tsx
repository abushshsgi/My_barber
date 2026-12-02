import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  FlaskConical,
  Heart,
  Package,
  ScanLine,
  Sparkles,
  HelpCircle,
} from "lucide-react";
import { fetchAdminHairAdvisorStats, fetchAdminParvarishStats } from "@/lib/admin-api";
import { KPICard } from "@/components/admin/KPICard";
import { EmptyState } from "@/components/admin/EmptyState";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/parvarish/")({
  component: ParvarishIndexPage,
});

const VERDICT_LABEL: Record<string, string> = {
  good: "Yaxshi",
  caution: "Ehtiyot",
  bad: "Yomon",
  dangerous: "Xavfli",
};

function ParvarishIndexPage() {
  const stats = useQuery({
    queryKey: ["admin", "parvarish", "stats"],
    queryFn: fetchAdminParvarishStats,
  });
  const advisor = useQuery({
    queryKey: ["admin", "hair-advisor", "stats"],
    queryFn: fetchAdminHairAdvisorStats,
  });

  return (
    <AdminSectionCard
      title="Parvarish statistikasi"
      description="Soch mahsulotlari katalogi va Hair Advisor — faqat backend statistikasi."
    >
      <AdminQueryBoundary
        isLoading={stats.isLoading}
        isError={stats.isError}
        error={stats.error}
        onRetry={() => void stats.refetch()}
      >
        {stats.data ? (
          <ParvarishStatsBody
            data={stats.data}
            ha={advisor.data}
            advisorError={advisor.isError}
          />
        ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}

function ParvarishStatsBody({
  data,
  ha,
  advisorError,
}: {
  data: NonNullable<Awaited<ReturnType<typeof fetchAdminParvarishStats>>>;
  ha?: Awaited<ReturnType<typeof fetchAdminHairAdvisorStats>>;
  advisorError: boolean;
}) {

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KPICard label="Care mahsulotlar" value={data.products_total} icon={Package} />
        <KPICard label="Nashr qilingan" value={data.products_published} icon={Sparkles} />
        <KPICard label="Likes" value={data.likes_total ?? 0} icon={Heart} />
        <KPICard label="Tarkib skanlar" value={data.scans_total} icon={ScanLine} />
        <KPICard label="Bugun" value={data.scans_today} icon={FlaskConical} />
      </div>

      {ha ? (
        <div className="space-y-4">
          <h3 className="font-heading text-sm font-semibold">Hair Advisor studio</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <KPICard label="HA mahsulotlar" value={ha.hair_products_total ?? 0} icon={Package} />
            <KPICard label="Tekshirilgan" value={ha.hair_products_verified ?? 0} icon={Sparkles} />
            <KPICard label="Tekshirilmagan" value={ha.hair_products_unverified ?? 0} icon={AlertTriangle} />
            <KPICard label="Ingredientlar" value={ha.ingredients_in_db} icon={FlaskConical} />
            <KPICard label="Noma'lum token" value={ha.unknown_ingredients_open ?? 0} icon={HelpCircle} />
            <KPICard label="Tahlillar" value={ha.analyses_total ?? ha.successful_analyses} icon={ScanLine} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <KPICard label="Hair skanlar" value={ha.total_scans} icon={ScanLine} />
            <KPICard label="Muvaffaqiyatli" value={ha.successful_analyses} icon={Sparkles} />
            <KPICard label="Xatolik" value={ha.failed_analyses} icon={FlaskConical} />
            <KPICard label="OCR xato" value={ha.ocr_failures} icon={Package} />
            <KPICard label="AI chaqiruv" value={ha.ai_explain.calls} icon={Heart} />
          </div>
          <p className="text-xs text-muted-foreground">
            Care tekshirilmagan: {ha.unverified_products} · Noma&apos;lum mahsulot skanlari: {ha.unknown_products} ·
            Noma&apos;lum occurrence jami: {ha.unknown_ingredient_occurrences_total ?? 0} · AI o&apos;rtacha:{" "}
            {ha.ai_explain.avg_latency_ms} ms · taxminiy ${ha.ai_explain.estimated_cost_usd}
          </p>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link to="/admin/parvarish/catalog" className="font-medium text-primary hover:underline">
              Katalog
            </Link>
            <Link to="/admin/parvarish/ingredients" className="font-medium text-primary hover:underline">
              Ingredientlar
            </Link>
            <Link to="/admin/parvarish/unknown-ingredients" className="font-medium text-primary hover:underline">
              Noma&apos;lum navbat
            </Link>
            <Link to="/admin/parvarish/operations" className="font-medium text-primary hover:underline">
              AI operatsiyalar
            </Link>
            <Link to="/admin/parvarish/verification" className="font-medium text-primary hover:underline">
              Tekshiruv
            </Link>
          </div>
        </div>
      ) : advisorError ? (
        <EmptyState title="Hair Advisor statistikasi yuklanmadi" description="Admin huquqini tekshiring." />
      ) : null}

      {data.recent_scans.length === 0 ? (
        <EmptyState title="Skanlar yo'q" description="Userlar mahsulot tarkibini skan qilganda shu yerda ko'rinadi." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mahsulot</TableHead>
                <TableHead>Natija</TableHead>
                <TableHead className="text-right">Ball</TableHead>
                <TableHead>Vaqt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recent_scans.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="font-medium">{row.product_name || row.extracted_name || "Noma'lum"}</div>
                    <div className="text-xs text-muted-foreground">user #{row.user_id}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.verdict === "good" ? "default" : "secondary"}>
                      {VERDICT_LABEL[row.verdict] || row.verdict}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{row.safety_score}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {row.created_at ? new Date(row.created_at).toLocaleString("uz-UZ") : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}