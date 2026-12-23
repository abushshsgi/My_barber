import { API_ORIGIN } from "../api/config";

export type MobileGuideSummary = {
  stable_id: string;
  title: string;
  description: string;
};

export async function fetchMobileGuides(
  route: string,
  locale = "uz",
  token?: string,
): Promise<MobileGuideSummary[]> {
  const base = API_ORIGIN.replace(/\/+$/, "");
  const q = new URLSearchParams({ audience: "mobile", locale, route });
  const res = await fetch(`${base}/api/v1/product-guides/?${q}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { guides: MobileGuideSummary[] };
  return data.guides;
}

export type MobileGuideStep = { title: string; body: string; step_kind?: string; target_id?: string };

export async function fetchMobileGuideDetail(
  stableId: string,
  locale = "uz",
): Promise<{ title: string; steps: MobileGuideStep[] } | null> {
  const base = API_ORIGIN.replace(/\/+$/, "");
  const res = await fetch(`${base}/api/v1/product-guides/${encodeURIComponent(stableId)}/?locale=${locale}`);
  if (!res.ok) return null;
  return res.json() as Promise<{ title: string; steps: { title: string; body: string }[] }>;
}