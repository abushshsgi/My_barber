import { Link, createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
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
import { AdminQuickLink, AdminSectionCard } from "@/components/admin/AdminPageShell";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { Button } from "@/components/ui/button";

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

  return (
    <AdminSectionCard
      title="Umumiy ko'rinish"
      description="Locale, workflow va SEO — nashr owner ruxsatisiz amalga oshirilmaydi."
      action={
        <Button asChild size="sm">
          <Link to="/admin/content/articles">Maqolalar</Link>
        </Button>
      }
    >
      <AdminQueryBoundary
        isLoading={overview.isLoading}
        isError={overview.isError}
        error={overview.error}
        onRetry={() => void overview.refetch()}
      >
        {overview.data ? <ContentOverviewBody data={overview.data} /> : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}

function ContentOverviewBody({ data }: { data: AdminContentOverview }) {
  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        DB: {data.data_source} · Yangilangan: {new Date(data.generated_at).toLocaleString()}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <AdminQuickLink to="/admin/content/articles" label="Maqolalar" icon={FileText} />
        <AdminQuickLink to="/admin/content/calendar" label="Kalendar" icon={Calendar} />
        <AdminQuickLink to="/admin/content/translations" label="Tarjima" icon={Languages} />
        <AdminQuickLink to="/admin/content/seo-analytics" label="SEO" icon={LineChart} />
        <AdminQuickLink to="/admin/content/ai-writer" label="AI yozuvchi" icon={Sparkles} />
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
        title="So'nggi yangilanishlar yo'q"
        description="Maqolalar tahrirlanganda bu yerda ko'rinadi."
      />
    );
  }
  return (
    <div>
      <h3 className="font-heading text-sm font-semibold mb-3">So'nggi tahrirlar</h3>
      <motionless className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sarlavha</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Locale</TableHead>
              <TableHead>Workflow</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium max-w-[200px] truncate">
                  <Link
                    to="/admin/content/articles/$articleId"
                    params={{ articleId: r.id }}
                    className="hover:underline"
                  >
                    {r.title}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">{r.slug}</TableCell>
                <TableCell>{r.locale.toUpperCase()}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{WORKFLOW_LABEL[r.workflow_status] ?? r.workflow_status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </motionless>
    </div>
  );
}

function motionless({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}