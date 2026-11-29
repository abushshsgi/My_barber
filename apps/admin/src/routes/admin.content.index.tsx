import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Globe, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import { fetchAdminContentOverview, type AdminContentOverview } from "@/lib/admin-api";
import { KPICard } from "@/components/admin/KPICard";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/content/")({
  component: ContentOverviewPage,
});

const WORKFLOW_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "Tekshiruvda",
  approved: "Tasdiqlangan",
  scheduled: "Rejalashtirilgan",
  archived: "Arxiv",
};

function ContentOverviewPage() {
  const overview = useQuery({
    queryKey: ["admin", "content", "overview"],
    queryFn: fetchAdminContentOverview,
  });

  if (overview.isLoading) return <CardSkeleton className="h-48" />;
  const data = overview.data;
  if (!data) {
    return <EmptyState title="Ma'lumot yuklanmadi" description="Qayta urinib ko'ring." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Content Studio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          SEO maqolalari — haqiqiy DB ({data.data_source}). Yangilangan:{" "}
          {new Date(data.generated_at).toLocaleString()}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Mavzu (slug)" value={data.article_topics} icon={FileText} />
        <KPICard label="Locale versiyalar" value={data.locale_versions} icon={Globe} />
        <KPICard label="Nashr (locale)" value={data.published_locale_versions} icon={CheckCircle2} />
        <KPICard label="Draft (locale)" value={data.draft_locale_versions} icon={Clock} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Tekshiruvda" value={data.in_review} icon={Clock} />
        <KPICard label="Tasdiqlangan" value={data.approved} icon={CheckCircle2} />
        <KPICard label="Tarjima yetishmaydi" value={data.topics_missing_translation} icon={Globe} />
        <KPICard label="SEO muammosi" value={data.locale_rows_with_seo_issues} icon={AlertTriangle} />
      </div>

      <RecentTable rows={data.recent_updates} />
    </div>
  );
}

function RecentTable({ rows }: { rows: AdminContentOverview["recent_updates"] }) {
  if (!rows.length) {
    return (
      <EmptyState
        title="Yangilanishlar yo'q"
        description="Maqolalar tahrirlanganda shu yerda ko'rinadi."
      />
    );
  }
  return (
    <div className="rounded-2xl border border-border bg-card">
      <h2 className="border-b border-border px-4 py-3 font-heading text-sm font-semibold">
        So'nggi yangilanishlar
      </h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Sarlavha</TableHead>
            <TableHead>Slug</TableHead>
            <TableHead>Locale</TableHead>
            <TableHead>Workflow</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="font-medium">{row.title}</TableCell>
              <TableCell className="text-muted-foreground">{row.slug}</TableCell>
              <TableCell>{row.locale.toUpperCase()}</TableCell>
              <TableCell>
                <Badge variant="outline">{WORKFLOW_LABEL[row.workflow_status] ?? row.workflow_status}</Badge>
              </TableCell>
              <TableCell className="text-right">
                <Link
                  to="/admin/content/articles/$articleId"
                  params={{ articleId: row.id }}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Tahrir
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}