export type GuideLocale = "uz" | "ru" | "en";

export type GuideAudience = "user" | "admin" | "barber" | "mobile";

export type GuideStepKind = "welcome" | "spotlight" | "tooltip" | "route" | "drawer" | "completion";

export type GuideStep = {
  stable_step_id: string;
  sort_order: number;
  step_kind: GuideStepKind;
  target_id: string;
  route_path: string;
  allow_skip: boolean;
  meta: Record<string, unknown>;
  title: string;
  body: string;
  primary_cta: string;
  secondary_cta: string;
};

export type GuideSummary = {
  stable_id: string;
  audience: GuideAudience;
  category: string;
  route_patterns: string[];
  version_number: number;
  title: string;
  description: string;
};

export type GuideDetail = GuideSummary & {
  completion_message: string;
  steps: GuideStep[];
};

export type GuideProgressRow = {
  stable_id: string;
  status: "in_progress" | "paused" | "completed" | "skipped";
  current_step_index: number;
  version_number: number;
  last_seen_at?: string;
  title?: string;
};

export type GuideEngineConfig = {
  audience: GuideAudience;
  locale: GuideLocale;
  routePath: string;
  apiBase: string;
  getAccessToken?: () => string | null;
  navigate?: (path: string) => void;
  reducedMotion?: boolean;
  /** When false, skip per-route suggestion fetch (manual Help Center guides only). */
  enableRouteSuggestions?: boolean;
};