import { useMemo } from "react";
import { useRouterState, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { GuideProvider } from "@mybarber/interactive-guides";
import "@mybarber/interactive-guides/styles.css";
import { API_BASE, getUserAccessToken } from "@/lib/api/client";
import { resolveFetchBase } from "@/lib/api/base-url";
import type { ReactNode } from "react";

function useReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function InteractiveGuidesBridge({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const locale = (i18n.language?.slice(0, 2) || "uz") as "uz" | "ru" | "en";
  const apiBase = `${resolveFetchBase(API_BASE)}/api/v1`;
  const reducedMotion = useReducedMotion();

  const config = useMemo(
    () => ({
      audience: "user" as const,
      locale,
      routePath: pathname,
      apiBase,
      getAccessToken: () => getUserAccessToken(),
      navigate: (path: string) => {
        void navigate({ to: path });
      },
      reducedMotion,
      enableRouteSuggestions: false,
    }),
    [apiBase, locale, navigate, pathname, reducedMotion],
  );

  return <GuideProvider config={config}>{children}</GuideProvider>;
}
