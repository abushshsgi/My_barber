import { useEffect, useRef } from "react";
import { useGuideEngine } from "@mybarber/interactive-guides";

const SESSION_KEY = "mysaloon_route_guide_seen";

export function RouteGuideAutostart() {
  const { suggestForRoute, startGuide } = useGuideEngine();
  const started = useRef(false);

  useEffect(() => {
    if (started.current || suggestForRoute.length === 0) return;
    const stableId = suggestForRoute[0]?.stable_id;
    if (!stableId || stableId === "user.welcome.onboarding") return;
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      const seen = raw ? (JSON.parse(raw) as string[]) : [];
      if (seen.includes(stableId)) return;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify([...seen, stableId]));
    } catch {
      /* ignore */
    }
    started.current = true;
    void startGuide(stableId);
  }, [startGuide, suggestForRoute]);

  return null;
}
