function parts(version: string): number[] {
  const core = String(version ?? "")
    .trim()
    .replace(/^v/i, "")
    .split(/[-+]/)[0];
  return core.split(".").map((p) => {
    const n = Number.parseInt(p, 10);
    return Number.isFinite(n) ? n : 0;
  });
}

/** Returns 1 when `a > b`, -1 when `a < b`, 0 when equal (major.minor.patch). */
export function compareSemVer(a: string, b: string): -1 | 0 | 1 {
  const pa = parts(a);
  const pb = parts(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

export function isSemVerGte(a: string, b: string): boolean {
  return compareSemVer(a, b) >= 0;
}
