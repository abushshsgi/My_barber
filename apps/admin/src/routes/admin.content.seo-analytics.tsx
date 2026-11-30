import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/admin/EmptyState";
import { fetchSeoAnalyticsOverview, type SeoAnalyticsOverview } from "@/lib/product-guides-api";

export const Route = createFileRoute("/admin/content/seo-analytics")({
  component: ContentSeoAnalyticsPage,
});

function ContentSeoAnalyticsPage() {
  const [data, setData] = useState<SeoAnalyticsOverview | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchSeoAnalyticsOverview()
      .then(setData)
      .catch(() => setError(true));
  }, []);

  if (error) {
    return (
      <EmptyState
        title="SEO analitika yuklanmadi"
        description="API ulanishini tekshiring."
      />
    );
  }

  if (!data) {
    return <p className="p-6 text-sm text-muted-foreground">Yuklanmoqda…</p>;
  }

  const gsc = data.connections.gsc;
  const ga4 = data.connections.ga4;

  return (
    <div className="space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">SEO analitika</h1>
        <p className="text-sm text-muted-foreground">GSC va GA4 — haqiqiy ulanish holati</p>
      </header>
      <motionGrid gsc={gsc} ga4={ga4} gscRows={data.gsc_recent.length} ga4Rows={data.ga4_recent.length} />
    </div>
  );
}

function motionGrid({
  gsc,
  ga4,
  gscRows,
  ga4Rows,
}: {
  gsc: { state: string; property: string; reason: string };
  ga4: { state: string; property: string; reason: string };
  gscRows: number;
  ga4Rows: number;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ConnectionCard
        title="Google Search Console"
        state={gsc.state}
        property={gsc.property}
        reason={gsc.reason}
        rows={gscRows}
      />
      <ConnectionCard
        title="Google Analytics 4"
        state={ga4.state}
        property={ga4.property}
        reason={ga4.reason}
        rows={ga4Rows}
      />
    </div>
  );
}

function ConnectionCard({
  title,
  state,
  property,
  reason,
  rows,
}: {
  title: string;
  state: string;
  property: string;
  reason: string;
  rows: number;
}) {
  const connected = state === "connected";
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-2 text-sm">
        Holat:{" "}
        <span className={connected ? "text-emerald-600" : "text-amber-600"}>
          {connected ? "Ulangan (kredensiallar bor)" : "Ulanmagan"}
        </span>
      </p>
      {property ? <p className="mt-1 text-xs text-muted-foreground">Property: {property}</p> : null}
      {!connected && reason ? (
        <p className="mt-2 text-xs text-muted-foreground">Sabab: {reason}</p>
      ) : null}
      <p className="mt-3 text-sm text-muted-foreground">Snapshot qatorlar: {rows}</p>
      {!connected ? (
        <p className="mt-2 text-xs text-muted-foreground">
          GOOGLE_GSC_PROPERTY_URL / GOOGLE_GA4_PROPERTY_ID va service account JSON server env da sozlang.
        </p>
      ) : null}
    </div>
  );
}