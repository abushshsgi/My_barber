import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import {
  fetchAdminContentAiProviderStatus,
  type AdminContentAiProviderStatus,
} from "@/lib/admin-api";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const REASON_LABEL: Record<string, string> = {
  content_ai_mock_only: "Mock-only rejim — jonli Gemini bloklangan",
  missing_credentials: "Gemini kaliti yoki provayder sozlanmagan",
  mock_only_local: "Lokal sinov (DEBUG) — sintetik yoki mock",
  test_fixture: "CI fixture — haqiqiy AI emas",
};

function StateIcon({ state }: { state: AdminContentAiProviderStatus["state"] }) {
  if (state === "ready") return <CheckCircle2 className="size-4 text-emerald-600" />;
  if (state === "fixture") return <Info className="size-4 text-amber-600" />;
  return <AlertTriangle className="size-4 text-amber-600" />;
}

function DiagnosticsBody({ data }: { data: AdminContentAiProviderStatus }) {
  const queue = data.queue;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <StateIcon state={data.state} />
        <span className="font-medium capitalize">{data.state}</span>
        <Badge variant="outline">{data.provider}</Badge>
        <Badge variant="secondary">{data.model}</Badge>
        {data.is_synthetic ? (
          <Badge className="bg-amber-500/15 text-amber-800 hover:bg-amber-500/15">Sintetik</Badge>
        ) : null}
      </div>
      {data.reason ? (
        <p className="text-muted-foreground">{REASON_LABEL[data.reason] ?? data.reason}</p>
      ) : (
        <p className="text-emerald-700">Jonli Gemini ulangan — generatsiya byudjet va RBAC bilan cheklangan.</p>
      )}
      <ul className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
        <li>Gemini kalit: {data.gemini_api_key_configured ? "mavjud" : "yo‘q"}</li>
        <li>Mock-only: {String(data.content_ai_mock_only)}</li>
        <li>Navbat (Redis): {data.queue_enabled ? "yoqilgan" : "o‘chiq / sync"}</li>
        <li>
          Worker: {queue?.workers ?? 0} · Navbat chuqurligi: {queue?.depth ?? 0} · DB queued:{" "}
          {queue?.queued_db ?? 0}
        </li>
      </ul>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/ai-control/features">AI Control</Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/admin/content/ai-jobs">AI navbat</Link>
        </Button>
      </div>
    </div>
  );
}

export function ContentAiProviderDiagnostics() {
  const status = useQuery({
    queryKey: ["admin", "content", "ai-status"],
    queryFn: fetchAdminContentAiProviderStatus,
    refetchInterval: 20_000,
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">AI provayder diagnostika</CardTitle>
      </CardHeader>
      <CardContent>
        <AdminQueryBoundary
          isLoading={status.isLoading}
          isError={status.isError}
          error={status.error}
          onRetry={() => void status.refetch()}
        >
          {status.data ? <DiagnosticsBody data={status.data} /> : null}
        </AdminQueryBoundary>
      </CardContent>
    </Card>
  );
}