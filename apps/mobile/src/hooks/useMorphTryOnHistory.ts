import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  fetchMorphAiGenerations,
  formatMorphUserError,
  type MorphAiGeneration,
} from "../api/ai";
import {
  isMorphGenerationsStale,
  readMorphGenerationsCache,
  writeMorphGenerationsCache,
} from "../lib/morph-generations-cache";
import { normalizeMorphGenerations } from "../lib/morph-generations-list";
import { prefetchMorphGenerationThumbs } from "../lib/morph-generations-prefetch";
import { isOnline, subscribeNetwork } from "../lib/network-status";

type LoadOpts = { silent?: boolean };

export function useMorphTryOnHistory(isAuthenticated: boolean) {
  const { t } = useTranslation();
  const [items, setItems] = useState<MorphAiGeneration[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const loadingRef = useRef(false);
  const itemsLenRef = useRef(0);
  const cacheUpdatedAtRef = useRef<string | null>(null);
  const hydratedRef = useRef(false);
  const hasLoadedRef = useRef(false);
  hasLoadedRef.current = hasLoaded;
  itemsLenRef.current = items.length;

  const load = useCallback(
    async (opts?: LoadOpts) => {
      if (!isAuthenticated) {
        setItems([]);
        setError(t("morph.historyLogin"));
        setHasLoaded(true);
        return;
      }
      if (loadingRef.current) return;
      loadingRef.current = true;

      const silent = opts?.silent === true;
      if (!silent) setLoading(true);
      if (!silent && itemsLenRef.current === 0) setError(null);

      try {
        if (!isOnline()) {
          throw new Error(t("offline.body"));
        }
        const rows = await fetchMorphAiGenerations();
        const normalized = normalizeMorphGenerations(rows);
        setItems(normalized);
        setError(null);
        setHasLoaded(true);
        await writeMorphGenerationsCache(normalized);
        cacheUpdatedAtRef.current = new Date().toISOString();
        void prefetchMorphGenerationThumbs(normalized, { limit: 8, width: 360 });
      } catch (err) {
        const msg = formatMorphUserError(
          err instanceof Error ? err.message : "",
          t("morph.historyLoadFail"),
        );
        setError(msg);
        if (!hasLoadedRef.current) setItems([]);
      } finally {
        setLoading(false);
        loadingRef.current = false;
      }
    },
    [isAuthenticated, t],
  );

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!isAuthenticated) {
      hydratedRef.current = false;
      cacheUpdatedAtRef.current = null;
      return;
    }
    let cancelled = false;
    void (async () => {
      const cached = await readMorphGenerationsCache();
      if (cancelled) return;
      if (cached?.items.length) {
        const normalized = normalizeMorphGenerations(cached.items);
        setItems(normalized);
        cacheUpdatedAtRef.current = cached.updatedAt;
        setHasLoaded(true);
        void prefetchMorphGenerationThumbs(normalized, { limit: 6, width: 320 });
      }
      hydratedRef.current = true;
      if (isMorphGenerationsStale(cacheUpdatedAtRef.current)) {
        void loadRef.current({ silent: (cached?.items.length ?? 0) > 0 });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    return subscribeNetwork((online) => {
      if (online && isAuthenticated && error) {
        void load({ silent: itemsLenRef.current > 0 });
      }
    });
  }, [error, isAuthenticated, load]);

  const refreshIfStale = useCallback(() => {
    if (!isAuthenticated || !hydratedRef.current) return;
    if (!isMorphGenerationsStale(cacheUpdatedAtRef.current)) return;
    void load({ silent: itemsLenRef.current > 0 });
  }, [isAuthenticated, load]);

  return {
    items,
    loading,
    error,
    hasLoaded,
    load,
    refreshIfStale,
  };
}