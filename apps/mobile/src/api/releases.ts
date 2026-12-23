import { apiJson } from "./client";

import type { PlatformUpdateDecision } from "@mybarber/shared/platform-api";
import { normalizeUpdateDecision } from "@mybarber/shared/platform-api";

export type MobileUpdateCheck = {
  platform: string;
  installed_version: string;
  installed_build: number | null;
  update_available: boolean;
  update_required: boolean;
  maintenance_mode: boolean;
  latest_version: string;
  latest_build: number | null;
  store_url: string;
  release_notes: { body?: string; title?: string };
  feature_flags: Record<string, unknown>;
  reason: string;
  decision?: PlatformUpdateDecision;
};

export async function fetchMobileUpdateCheck(params: {
  platform: "android" | "ios";
  version: string;
  build?: number;
  locale: string;
  channel?: string;
}): Promise<MobileUpdateCheck> {
  const q = new URLSearchParams({
    platform: params.platform,
    version: params.version,
    locale: params.locale,
  });
  if (params.channel) q.set("channel", params.channel);
  if (params.build != null) q.set("build", String(params.build));
  const raw = await apiJson<MobileUpdateCheck>(`/api/v1/platform/update-check/?${q.toString()}`);
  return { ...raw, decision: normalizeUpdateDecision(raw) };
}