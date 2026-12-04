import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchGuideDetail, fetchGuidesForRoute, postGuideProgress } from "./api";
import { GuideOverlay } from "./GuideOverlay";
import type { GuideDetail, GuideEngineConfig, GuideSummary } from "./types";

type GuideContextValue = {
  activeGuide: GuideDetail | null;
  startGuide: (stableId: string) => Promise<void>;
  suggestForRoute: GuideSummary[];
  closeGuide: () => void;
};

const GuideContext = createContext<GuideContextValue | null>(null);

const LOCAL_KEY = "mysaloon_guide_progress_v1";

function readLocalProgress(): Record<string, { status: string; index: number }> {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, { status: string; index: number }>;
  } catch {
    return {};
  }
}

function writeLocalProgress(stableId: string, status: string, index: number) {
  try {
    const all = readLocalProgress();
    all[stableId] = { status, index };
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

export function GuideProvider({ config, children }: { config: GuideEngineConfig; children: ReactNode }) {
  const [suggestions, setSuggestions] = useState<GuideSummary[]>([]);
  const [active, setActive] = useState<GuideDetail | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [open, setOpen] = useState(false);

  const routeSuggestionsEnabled = config.enableRouteSuggestions !== false;

  useEffect(() => {
    if (!routeSuggestionsEnabled) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    fetchGuidesForRoute(config.apiBase, {
      audience: config.audience,
      locale: config.locale,
      route: config.routePath,
    })
      .then((rows) => {
        if (!cancelled) setSuggestions(rows);
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [
    config.apiBase,
    config.audience,
    config.locale,
    config.routePath,
    routeSuggestionsEnabled,
  ]);

  const persist = useCallback(
    async (stableId: string, status: string, index: number) => {
      writeLocalProgress(stableId, status, index);
      const token = config.getAccessToken?.();
      if (!token) return;
      try {
        await postGuideProgress(config.apiBase, stableId, token, {
          current_step_index: index,
          status,
        });
      } catch {
        /* offline */
      }
    },
    [config],
  );

  const startGuide = useCallback(
    async (stableId: string) => {
      const detail = await fetchGuideDetail(config.apiBase, stableId, config.locale);
      const local = readLocalProgress()[stableId];
      const idx =
        local?.status === "completed" || local?.status === "skipped" ? 0 : (local?.index ?? 0);
      setActive(detail);
      setStepIndex(idx);
      setOpen(true);
    },
    [config.apiBase, config.locale],
  );

  const closeGuide = useCallback(() => {
    setOpen(false);
    setActive(null);
    setStepIndex(0);
  }, []);

  const onClose = useCallback(
    (reason: "skip" | "complete" | "dismiss") => {
      if (!active) return closeGuide();
      const status = reason === "complete" ? "completed" : reason === "skip" ? "skipped" : "paused";
      void persist(active.stable_id, status, stepIndex);
      closeGuide();
    },
    [active, closeGuide, persist, stepIndex],
  );

  const value = useMemo(
    () => ({
      activeGuide: active,
      startGuide,
      suggestForRoute: suggestions,
      closeGuide,
    }),
    [active, startGuide, suggestions, closeGuide],
  );

  return (
    <GuideContext.Provider value={value}>
      {children}
      <GuideOverlay
        guide={active}
        open={open}
        stepIndex={stepIndex}
        onStepChange={setStepIndex}
        onClose={onClose}
        reducedMotion={config.reducedMotion}
      />
    </GuideContext.Provider>
  );
}

export function useGuideEngine() {
  const ctx = useContext(GuideContext);
  if (!ctx) throw new Error("useGuideEngine must be used within GuideProvider");
  return ctx;
}