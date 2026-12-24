import { createContext, useContext, type ReactNode } from "react";
import { AUTH_ACCENT, type AuthAccent } from "@/lib/auth-desktop-variant";

const AuthAccentContext = createContext<AuthAccent>(AUTH_ACCENT);

export function AuthAccentProvider({ accent, children }: { accent: AuthAccent; children: ReactNode }) {
  return <AuthAccentContext.Provider value={accent}>{children}</AuthAccentContext.Provider>;
}

export function useAuthAccent() {
  return useContext(AuthAccentContext);
}
