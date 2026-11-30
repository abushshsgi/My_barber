import type { GuideDetail, GuideLocale, GuideProgressRow, GuideSummary } from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`Guide API ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function fetchGuidesForRoute(
  apiBase: string,
  params: { audience: string; locale: GuideLocale; route: string },
): Promise<GuideSummary[]> {
  const q = new URLSearchParams({
    audience: params.audience,
    locale: params.locale,
    route: params.route,
  });
  const data = await request<{ guides: GuideSummary[] }>(`${apiBase}/product-guides/?${q}`);
  return data.guides;
}

export async function fetchGuideDetail(
  apiBase: string,
  stableId: string,
  locale: GuideLocale,
): Promise<GuideDetail> {
  return request<GuideDetail>(`${apiBase}/product-guides/${encodeURIComponent(stableId)}/?locale=${locale}`);
}

export async function fetchHelpCenter(
  apiBase: string,
  params: { audience: string; locale: GuideLocale },
): Promise<{ categories: { id: string; guides: GuideSummary[] }[] }> {
  const q = new URLSearchParams({ audience: params.audience, locale: params.locale });
  return request(`${apiBase}/product-guides/help-center/?${q}`);
}

export async function postGuideProgress(
  apiBase: string,
  stableId: string,
  token: string,
  body: { current_step_index: number; status: string; step_state?: Record<string, unknown> },
): Promise<void> {
  await request(`${apiBase}/product-guides/${encodeURIComponent(stableId)}/progress/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

export async function fetchMyProgress(apiBase: string, token: string, locale: GuideLocale): Promise<GuideProgressRow[]> {
  const data = await request<{ progress: GuideProgressRow[] }>(
    `${apiBase}/product-guides/me/progress/?locale=${locale}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data.progress;
}