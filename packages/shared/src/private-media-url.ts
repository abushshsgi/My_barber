export function needsPrivateMediaRefresh(url: string | null | undefined): boolean {
  const raw = url?.trim() ?? "";
  const m = raw.match(/(?:^|[?&])pexp=(\d+)/);
  if (!raw.includes("pmac=") || !m) return false;
  return Number(m[1]) <= Math.floor(Date.now() / 1000);
}
