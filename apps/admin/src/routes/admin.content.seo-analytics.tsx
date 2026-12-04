import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { EmptyState } from "@/components/admin/EmptyState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  fetchAdminContentSeoAnalytics,
  postAdminContentSeoAnalyticsSync,
  type AdminContentSeoAnalyticsOverview,
} from "@/lib/admin-api";

export const Route = createFileRoute("/admin/content/seo-analytics")({
  component: ContentSeoAnalyticsPage,
});

function ContentSeoAnalyticsPage() {
  const qc = useQueryClient();
  const overview = useQuery({
    queryKey: ["admin", "content", "seo-analytics"],
    queryFn: fetchAdminContentSeoAnalytics,
  });

  const sync = useMutation({
    mutationFn: (target: "gsc" | "ga4" | "all") => postAdminContentSeoAnalyticsSync(target),
    onSuccess: () => {
      toast.success("Sinxronlash navbatga qo'yildi");
      void qc.invalidateQueries({ queryKey: ["admin", "content", "seo-analytics"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (overview.isLoading) {
    return <p className="p-6 text-sm text-muted-foreground">Yuklanmoqda…</p>;
  }
  if (overview.isError || !overview.data) {
    return (
      <EmptyState title="SEO analitika yuklanmadi" description="API ulanishini tekshiring." />
    );
  }

  const data = overview.data;

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">SEO analitika</h1>
          <p className="text-sm text-muted-foreground">
            GSC/GA4 — faqat sinxronlangan haqiqiy snapshot. Maqola darajasidagi jamlanma published guide&apos;lar uchun.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={sync.isPending} onClick={() => sync.mutate("gsc")}>
            GSC sync
          </Button>
          <Button size="sm" variant="outline" disabled={sync.isPending} onClick={() => sync.mutate("ga4")}>
            GA4 sync
          </Button>
          <Button size="sm" disabled={sync.isPending} onClick={() => sync.mutate("all")}>
            Hammasi
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a href="/api/v1/admin/content/analytics/export.csv?target=combined">CSV (GSC+GA4)</a>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a href="/api/v1/admin/content/analytics/export.csv?target=first_party">CSV (first-party)</a>
          </Button>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <ConnectionCard provider="Google Search Console" connection={data.connections.gsc} lastSync={data.gsc_last_sync} />
        <ConnectionCard provider="Google Analytics 4" connection={data.connections.ga4} lastSync={data.ga4_last_sync} />
      </div>

      {data.connections.gsc.state !== "connected" || data.connections.ga4.state !== "connected" ? (
        <IntegrationSetupPanel setup={data.integration_setup} />
      ) : null}

      <Section title="First-party (28 kun)">
        {!data.first_party?.length ? (
          <p className="text-sm text-muted-foreground">
            Hali kunlik agregat yo&apos;q. Nashr qilingan maqolalar va o&apos;qish beacon ishlagandan keyin chiqadi.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border text-sm">
            {data.first_party.slice(0, 20).map((row) => (
              <li key={row.article_id} className="flex justify-between gap-2 px-4 py-2">
                <span>
                  {row.title} ({row.locale})
                </span>
                <span className="text-muted-foreground">
                  {row.page_views} ko&apos;rish · {row.helpful_votes} foydali
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Maqola darajasidagi samaradorlik (28 kun)">
        {!data.article_performance?.length ? (
          <p className="text-sm text-muted-foreground">
            Published maqola yo&apos;q yoki hali sync qilinmagan. Nashr va GSC/GA4 sync qilinganidan keyin qatorlar chiqadi.
          </p>
        ) : (
          <ArticlePerformanceTable rows={data.article_performance} />
        )}
      </Section>

      <Section title="Sinxronlash tarixi">
        {!data.sync_runs?.length ? (
          <p className="text-sm text-muted-foreground">Hali sync yozuvlari yo&apos;q.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {data.sync_runs.map((run) => (
              <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <Badge variant="outline" className="mr-2 uppercase">
                    {run.provider}
                  </Badge>
                  {run.status}
                  {run.rows_ingested ? ` · ${run.rows_ingested} qator` : null}
                </span>
                <time className="text-muted-foreground">{new Date(run.started_at).toLocaleString()}</time>
                {run.error_message ? (
                  <p className="w-full text-xs text-amber-700">{run.error_message}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="So'nggi GSC qatorlari (namuna)">
        <MetricTable
          headers={["Sana", "So'rov", "Sahifa", "Clicks", "Impressions"]}
          rows={(data.gsc_metrics ?? []).slice(0, 15).map((r) => [
            String(r.metric_date ?? ""),
            String(r.query ?? "—"),
            String(r.page_path ?? "—"),
            String(r.clicks ?? 0),
            String(r.impressions ?? 0),
          ])}
        />
      </Section>

      <Section title="So'nggi GA4 qatorlari (namuna)">
        <MetricTable
          headers={["Sana", "Sahifa", "Sessions", "Users", "Conversions"]}
          rows={(data.ga4_metrics ?? []).slice(0, 15).map((r) => [
            String(r.metric_date ?? ""),
            String(r.page_path ?? "—"),
            String(r.sessions ?? 0),
            String(r.active_users ?? 0),
            String(r.conversions ?? 0),
          ])}
        />
      </Section>

      <p className="text-xs text-muted-foreground">Yangilangan: {new Date(data.last_updated).toLocaleString()}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const REASON_LABELS: Record<string, string> = {
  missing_credentials: "Service account JSON yoki fayl yo'q",
  invalid_credentials: "Service account JSON noto'g'ri yoki client_email yo'q",
  missing_property: "Property URL/ID server env da belgilanmagan",
  sync_failed: "Oxirgi sinxronlash muvaffaqiyatsiz",
};

function reasonLabel(code: string): string {
  if (!code) return "";
  return REASON_LABELS[code] ?? code;
}

function ConnectionCard({
  provider,
  connection,
  lastSync,
}: {
  provider: string;
  connection: { state: string; property: string; reason: string };
  lastSync: string | null | undefined;
}) {
  const tone =
    connection.state === "connected"
      ? "text-emerald-600"
      : connection.state === "error"
        ? "text-red-600"
        : "text-amber-600";
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-lg font-bold">{provider}</h2>
      <p className="mt-2 text-sm">
        Holat: <span className={tone}>{connection.state}</span>
      </p>
      {connection.property ? <p className="mt-1 text-xs text-muted-foreground">Property: {connection.property}</p> : null}
      {connection.reason ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Sabab: <span className="font-medium text-foreground">{reasonLabel(connection.reason)}</span>
        </p>
      ) : null}
      {lastSync ? <p className="mt-2 text-xs text-muted-foreground">Oxirgi sync: {new Date(lastSync).toLocaleString()}</p> : null}
    </div>
  );
}

function IntegrationSetupPanel({
  setup,
}: {
  setup: AdminContentSeoAnalyticsOverview["integration_setup"];
}) {
  if (!setup) return null;
  return (
    <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-4">
      <h2 className="text-base font-semibold">Google integratsiya sozlash</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Service account: {setup.has_service_account ? "topildi" : "yo'q"}
        {setup.credential_issue ? ` (${reasonLabel(setup.credential_issue)})` : ""}
        {" · "}
        GSC property: {setup.gsc_property_configured ? "ha" : "yo'q"}
        {" · "}
        GA4 property: {setup.ga4_property_configured ? "ha" : "yo'q"}
      </p>
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Env o&apos;zgaruvchilar</p>
      <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
        {setup.env_vars.map((v) => (
          <li key={v}>
            <code className="text-xs">{v}</code>
          </li>
        ))}
      </ul>
      <ol className="mt-3 list-decimal pl-5 text-sm text-muted-foreground space-y-1">
        {setup.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}

type ArticlePerf = AdminContentSeoAnalyticsOverview["article_performance"][number];

function ArticlePerformanceTable({ rows }: { rows: ArticlePerf[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Maqola</th>
            <th className="px-3 py-2">GSC clicks</th>
            <th className="px-3 py-2">GSC impressions</th>
            <th className="px-3 py-2">GA4 sessions</th>
            <th className="px-3 py-2">Conversions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.article_id} className="border-t border-border">
              <td className="px-3 py-2">
                {r.title}
                <span className="ml-2 text-xs text-muted-foreground">
                  {r.slug} · {r.locale.toUpperCase()}
                </span>
              </td>
              <td className="px-3 py-2">{r.gsc_clicks}</td>
              <td className="px-3 py-2">{r.gsc_impressions}</td>
              <td className="px-3 py-2">{r.ga4_sessions}</td>
              <td className="px-3 py-2">{r.ga4_conversions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MetricTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  if (!rows.length) {
    return <p className="text-sm text-muted-foreground">Ma&apos;lumot yo&apos;q — sync kerak.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-3 py-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cols, i) => (
            <tr key={i} className="border-t border-border">
              {cols.map((c, j) => (
                <td key={j} className="max-w-[240px] truncate px-3 py-2" title={c}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}