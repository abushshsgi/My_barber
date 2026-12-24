export type PlatformUpdateDecision =
  | "up_to_date"
  | "optional_update"
  | "required_update"
  | "maintenance"
  | "unavailable";

export type PlatformChangelog = {
  title: string;
  body: string;
};

export type PlatformReleaseSummary = {
  id: number;
  platform_version: string;
  published_at: string | null;
  component?: string;
  channel?: string;
  changelog?: PlatformChangelog | null;
};

export type PlatformReleaseDetail = PlatformReleaseSummary;

export type PlatformReleasesPage = {
  count: number;
  next: string | null;
  previous: string | null;
  results: PlatformReleaseSummary[];
};

export type PlatformAbout = {
  links?: Record<string, string>;
  whats_new?: {
    title: string;
    body: string;
    platform_version: string;
  } | null;
};

type UpdateCheckLike = {
  decision?: string | null;
  update_available?: boolean;
  update_required?: boolean;
  maintenance_mode?: boolean;
};

const DECISIONS = new Set<PlatformUpdateDecision>([
  "up_to_date",
  "optional_update",
  "required_update",
  "maintenance",
  "unavailable",
]);

/** Server `decision` when valid; otherwise derived from the legacy boolean flags. */
export function normalizeUpdateDecision(raw: UpdateCheckLike | null | undefined): PlatformUpdateDecision {
  if (!raw) return "unavailable";
  const explicit = raw.decision as PlatformUpdateDecision | undefined;
  if (explicit && DECISIONS.has(explicit)) return explicit;
  if (raw.maintenance_mode) return "maintenance";
  if (raw.update_required) return "required_update";
  if (raw.update_available) return "optional_update";
  return "up_to_date";
}

export function shouldOfferStoreUpdate(decision: PlatformUpdateDecision): boolean {
  return decision === "optional_update" || decision === "required_update";
}

export function createPlatformApiClient({
  baseUrl,
  fetchImpl,
}: {
  baseUrl: string;
  fetchImpl?: typeof fetch;
}) {
  const root = baseUrl.replace(/\/+$/, "");
  const doFetch = fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

  async function get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params ?? {})) {
      if (v !== undefined && v !== "") q.set(k, String(v));
    }
    const qs = q.toString();
    const res = await doFetch(`${root}/api/v1/platform${path}${qs ? `?${qs}` : ""}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`platform-api ${path} failed: ${res.status}`);
    }
    return (await res.json()) as T;
  }

  return {
    about: (locale?: string) => get<PlatformAbout>("/about/", { locale }),
    releases: (params?: {
      page?: number;
      page_size?: number;
      locale?: string;
      component?: string;
      channel?: string;
    }) => get<PlatformReleasesPage>("/releases/", params),
    releaseLatest: (locale?: string) =>
      get<PlatformReleaseDetail | null>("/releases/latest/", { locale }),
    releaseDetail: (releaseId: number, locale?: string) =>
      get<PlatformReleaseDetail>(`/releases/${releaseId}/`, { locale }),
  };
}
