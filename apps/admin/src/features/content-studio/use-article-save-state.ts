import { useCallback, useEffect, useRef, useState } from "react";
import {
  patchAdminContentArticle,
  type AdminContentArticle,
} from "@/lib/admin-api";

export type ArticleSaveState = "idle" | "dirty" | "saving" | "saved" | "error" | "conflict";

type Options = {
  articleId: string;
  serverArticle: AdminContentArticle | undefined;
  draft: Partial<AdminContentArticle>;
  dirty: boolean;
  debounceMs?: number;
  enabled?: boolean;
  onSaved?: (article: AdminContentArticle) => void;
};

export function useArticleSaveState({
  articleId,
  serverArticle,
  draft,
  dirty,
  debounceMs = 1500,
  enabled = true,
  onSaved,
}: Options) {
  const [saveState, setSaveState] = useState<ArticleSaveState>("idle");
  const timerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const saveGenerationRef = useRef(0);

  const saveNow = useCallback(async () => {
    if (!enabled || !dirty || !serverArticle || inFlightRef.current) return;
    const generation = ++saveGenerationRef.current;
    const revisionAtStart = serverArticle.content_revision;
    inFlightRef.current = true;
    setSaveState("saving");
    try {
      const updated = await patchAdminContentArticle(articleId, {
        title: draft.title,
        seo_title: draft.seo_title,
        meta_description: draft.meta_description,
        excerpt: draft.excerpt,
        content: draft.content,
        cover_image_path: draft.cover_image_path,
        cover_alt: draft.cover_alt,
        conversion_cta_href: draft.conversion_cta_href,
        conversion_cta_label: draft.conversion_cta_label,
        expected_revision: revisionAtStart,
      });
      if (generation !== saveGenerationRef.current) return;
      onSaved?.(updated);
      setSaveState("saved");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSaveState(msg.includes("yangilangan") || msg.includes("409") ? "conflict" : "error");
    } finally {
      inFlightRef.current = false;
    }
  }, [articleId, draft, dirty, enabled, onSaved, serverArticle]);

  useEffect(() => {
    if (!dirty) {
      // Keep "saved" visible after a successful write; only clear in-flight / stale dirty labels.
      setSaveState((prev) => (prev === "dirty" || prev === "saving" ? "idle" : prev));
      return;
    }
    setSaveState("dirty");
    if (!enabled) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void saveNow();
    }, debounceMs);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [dirty, draft, debounceMs, enabled, saveNow]);

  return { saveState, saveNow };
}

export function saveStateLabel(state: ArticleSaveState): string {
  switch (state) {
    case "dirty":
      return "Saqlanmagan";
    case "saving":
      return "Saqlanmoqda…";
    case "saved":
      return "Saqlandi";
    case "error":
      return "Xato";
    case "conflict":
      return "Konflikt";
    default:
      return "";
  }
}