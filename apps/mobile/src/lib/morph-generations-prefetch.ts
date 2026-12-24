import { Image } from "expo-image";
import type { MorphAiGeneration } from "../api/ai";
import { morphGenerationThumbUri } from "./morph-generations-list";

/** Grid uchun thumb URL'larni disk cache'ga oldindan yozadi. */
export async function prefetchMorphGenerationThumbs(
  items: MorphAiGeneration[],
  options?: { limit?: number; width?: number },
): Promise<void> {
  const limit = options?.limit ?? 8;
  const width = options?.width ?? 360;
  const slice = items.slice(0, limit);
  await Promise.all(
    slice.map(async (item) => {
      const uri = morphGenerationThumbUri(item, width);
      if (!uri) return;
      try {
        await Image.prefetch(uri, "memory-disk");
      } catch {
        /* network */
      }
    }),
  );
}