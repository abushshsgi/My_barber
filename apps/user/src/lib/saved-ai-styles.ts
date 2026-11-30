import { getActiveUserId } from "@/lib/face-profile";
import { fetchMorphAiFavoriteGenerations, setMorphAiGenerationFavorite } from "@/lib/api/ai";
import {
  findMorphGenerationByStyleId,
  loadMorphAiGenerations,
  patchMorphAiGenerationLocal,
  refreshMorphAiGenerationsCache,
} from "@/lib/morf-ai-gallery";

const LEGACY_KEY_PREFIX = "mysaloon.ai.savedStyles";

export type SavedAiStyle = {
  styleId: string;
  title: string;
  previewImage: string;
  savedAt: string;
};

/** Sessiya xotirasi — rasm URL lari saqlanmaydi. */
const favoriteStyleIds = new Set<string>();
let hydratedForUser: number | null = null;

function purgeLegacyLocalStorage() {
  if (typeof localStorage === "undefined") return;
  try {
    const userId = getActiveUserId();
    localStorage.removeItem(`${LEGACY_KEY_PREFIX}:guest`);
    if (userId) localStorage.removeItem(`${LEGACY_KEY_PREFIX}:${userId}`);
  } catch {
    /* noop */
  }
}

export async function hydrateSavedAiStylesFromServer(): Promise<void> {
  purgeLegacyLocalStorage();
  const userId = getActiveUserId();
  if (!userId) {
    favoriteStyleIds.clear();
    hydratedForUser = null;
    return;
  }
  if (hydratedForUser === userId && favoriteStyleIds.size) return;
  try {
    const rows = await fetchMorphAiFavoriteGenerations();
    favoriteStyleIds.clear();
    for (const row of rows) {
      if (row.style_id) favoriteStyleIds.add(row.style_id);
    }
    hydratedForUser = userId;
  } catch {
    // Offline / unauthenticated — keep client cache only.
  }
}

export function loadSavedAiStyles(): SavedAiStyle[] {
  return loadSavedAiStyleIds().map((styleId) => {
    const gen = findMorphGenerationByStyleId(styleId);
    return {
      styleId,
      title: gen?.title ?? styleId,
      previewImage: gen?.previewImage ?? "",
      savedAt: gen?.createdAt ?? new Date().toISOString(),
    };
  });
}

export function loadSavedAiStyleIds(): string[] {
  return [...favoriteStyleIds];
}

export function isAiStyleSaved(styleId: string): boolean {
  return favoriteStyleIds.has(styleId);
}

async function resolveGenerationId(styleId: string): Promise<number | null> {
  let gen = findMorphGenerationByStyleId(styleId);
  if (!gen?.serverId && getActiveUserId()) {
    await refreshMorphAiGenerationsCache();
    gen = findMorphGenerationByStyleId(styleId);
  }
  const serverId = gen?.serverId;
  if (serverId) return serverId;
  const numeric = gen?.id && /^\d+$/.test(gen.id) ? Number(gen.id) : null;
  return numeric;
}

export async function saveAiStyle(entry: SavedAiStyle): Promise<void> {
  favoriteStyleIds.add(entry.styleId);
  const userId = getActiveUserId();
  if (!userId) return;
  const generationId = await resolveGenerationId(entry.styleId);
  if (!generationId) return;
  try {
    await setMorphAiGenerationFavorite(generationId, true);
    const local = loadMorphAiGenerations().find(
      (g) => g.serverId === generationId || g.id === String(generationId),
    );
    if (local) patchMorphAiGenerationLocal(local.id, { isFavorite: true });
  } catch {
    /* toast at UI */
  }
}

export async function removeSavedAiStyle(styleId: string): Promise<void> {
  favoriteStyleIds.delete(styleId);
  const userId = getActiveUserId();
  if (!userId) return;
  const generationId = await resolveGenerationId(styleId);
  if (!generationId) return;
  try {
    await setMorphAiGenerationFavorite(generationId, false);
    const local = loadMorphAiGenerations().find(
      (g) => g.serverId === generationId || g.id === String(generationId),
    );
    if (local) patchMorphAiGenerationLocal(local.id, { isFavorite: false });
  } catch {
    /* noop */
  }
}

/** Sync API for components that cannot await — optimistic local toggle. */
export function saveAiStyleLocal(styleId: string) {
  favoriteStyleIds.add(styleId);
}

export function removeSavedAiStyleLocal(styleId: string) {
  favoriteStyleIds.delete(styleId);
}
