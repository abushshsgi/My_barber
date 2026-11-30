import { API_URL } from "./config";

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
  const base = API_URL.replace(/\/+$/, "");
  const q = new URLSearchParams({ audience: "mobile", locale, route });
  const res = await fetch(`${base}/api/v1/product-guides/?${q}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { guides: MobileGuideSummary[] };
  return data.guides;
}