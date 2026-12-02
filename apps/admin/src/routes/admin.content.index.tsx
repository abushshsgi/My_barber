import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  FileText,
  Globe,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Languages,
  LineChart,
  Calendar,
  Sparkles,
} from "lucide-react";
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
import { AdminPageShell, AdminQuickLink } from "@/components/admin/AdminPageShell";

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

  if (overview.isLoading) {
    return (
      <AdminPageShell title="Content Studio" description="Yuklanmoqda…">
        <CardSkeleton className="h-48" />
      </AdminPageShell>
    );
  }
  const data = overview.data;
  if (!data) {
    return (
      <AdminPageShell title="Content Studio">
        <EmptyState title="Ma'lumot yuklanmadi" description="Qayta urinib ko'ring." />
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell
      title="Content Studio"
      description={`SEO maqolalari — DB: ${data.data_source}. Yangilangan: ${new Date(data.generated_at).toLocaleString()}`}
      actions={
        <Link
          to="/admin/content/articles"
          className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
        >
          Maqolalar
        </Link>
      }
    >
      <motionless className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <AdminQuickLink to="/admin/content/articles" label="Maqolalar" icon={FileText} />
        <AdminQuickLink to="/admin/content/calendar" label="Kalendar" icon={Calendar} />
        <AdminQuickLink to="/admin/content/translations" label="Tarjima" icon={Languages} />
        <AdminQuickLink to="/admin/content/seo-analytics" label="SEO" icon={LineChart} />
        <AdminQuickLink to="/admin/content/ai-writer" label="AI yozuvchi" icon={Sparkles} />
      </motionless>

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
    </AdminPageShell>
  );
}

function motionless({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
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