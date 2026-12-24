import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MorphAiGeneration } from "../api/ai";

const STORAGE_KEY = "morph_tryon_generations_cache_v1";

export const MORPH_GENERATIONS_STALE_MS = 45_000;

export type MorphGenerationsCacheBlob = {
  updatedAt: string;
  items: MorphAiGeneration[];
};

export function isMorphGenerationsStale(
  updatedAt: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!updatedAt) return true;
  const t = Date.parse(updatedAt);
  if (!Number.isFinite(t)) return true;
  return nowMs - t > MORPH_GENERATIONS_STALE_MS;
}

export async function readMorphGenerationsCache(): Promise<MorphGenerationsCacheBlob | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MorphGenerationsCacheBlob;
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeMorphGenerationsCache(items: MorphAiGeneration[]): Promise<void> {
  try {
    const blob: MorphGenerationsCacheBlob = {
      updatedAt: new Date().toISOString(),
      items,
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(blob));
  } catch {
    /* local-only fallback */
  }
}

export async function clearMorphGenerationsCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}