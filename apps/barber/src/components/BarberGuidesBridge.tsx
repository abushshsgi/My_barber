import { useMemo, type ReactNode } from "react";
import { useRouterState, useNavigate } from "@tanstack/react-router";
import { GuideProvider } from "@mybarber/interactive-guides";
import "@mybarber/interactive-guides/styles.css";
import { getBarberAccessToken } from "@/lib/api";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "") || "";

export function BarberGuidesBridge({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const apiBase = `${API_BASE}/api/v1`;

  const config = useMemo(
    () => ({
      audience: "barber" as const,
      locale: "uz" as const,
      routePath: pathname,
      apiBase,
      getAccessToken: () => getBarberAccessToken(),
      navigate: (path: string) => {
        void navigate({ to: path });
      },
      reducedMotion: false,
    }),
    [apiBase, navigate, pathname],
  );

  return <GuideProvider config={config}>{children}</GuideProvider>;
}