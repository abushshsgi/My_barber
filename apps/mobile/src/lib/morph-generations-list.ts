import type { MorphAiGeneration } from "../api/ai";
import { resolveMediaUrl } from "../api/media";

/** Try-on tarixini ko‘rsatish: dublikat id, URL yo‘q qatorlar, yangidan eskiga. */
export function normalizeMorphGenerations(rows: MorphAiGeneration[]): MorphAiGeneration[] {
  const byId = new Map<number, MorphAiGeneration>();
  for (const row of rows) {
    if (!row.after_url && !row.before_url) continue;
    const prev = byId.get(row.id);
    if (!prev) {
      byId.set(row.id, row);
      continue;
    }
    const tNew = Date.parse(row.created_at) || 0;
    const tOld = Date.parse(prev.created_at) || 0;
    if (tNew >= tOld) byId.set(row.id, row);
  }
  return [...byId.values()].sort((a, b) => {
    const ta = Date.parse(a.created_at) || 0;
    const tb = Date.parse(b.created_at) || 0;
    return tb - ta;
  });
}

export function morphGenerationThumbUri(
  gen: MorphAiGeneration,
  width = 480,
): string | undefined {
  const raw = gen.after_url || gen.before_url;
  if (!raw) return undefined;
  return resolveMediaUrl(raw, { width }) || raw;
}