import { API_BASE } from "@/lib/api";

const API_MEDIA_RE = /^https?:\/\/(?:www\.)?api\.mysaloon\.uz(\/media\/.*)$/i;

export function needsPrivateMediaRefresh(url: string | null | undefined): boolean {
  const raw = url?.trim() ?? "";
  const m = raw.match(/(?:^|[?&])pexp=(\d+)/);
  if (!raw.includes("pmac=") || !m) return false;
  return Number(m[1]) <= Math.floor(Date.now() / 1000);
}

/** API yoki nisbiy media yo‘lini brauzer ochadigan absolyut/nisbiy URL ga aylantiradi. */
export function resolveMediaUrl(path: string | null | undefined): string | null {
  const raw = path?.trim();
  if (!raw) return null;

  const base = API_BASE.replace(/\/+$/, "");

  const apiMedia = raw.match(API_MEDIA_RE);
  if (apiMedia) return base ? `${base}${apiMedia[1]}` : apiMedia[1];

  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw;
  }
  if (raw.startsWith("/media/") || raw.startsWith("/covers/")) {
    return base ? `${base}${raw}` : raw;
  }
  if (raw.startsWith("/")) return raw;

  return base ? `${base}/${raw}` : `/${raw}`;
}
