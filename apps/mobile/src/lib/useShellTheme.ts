import { useContext } from "react";
import { appFontRegular } from "../theme/app-font";
import { SHELL_COLORS_LIGHT } from "@mybarber/shared/design-system";
import { AppShellContext } from "./AppShellContext";
import { useMorphAppearance } from "./MorphAppearanceContext";

export type ShellTheme = {
  morph: boolean;
  bg: string;
  fg: string;
  muted: string;
  surface: string;
  card: string;
  border: string;
  accent: string;
  iconTile: string;
  destructive: string;
  /** Tugma foni `fg`/`accent` bo‘lganda matn va ikonka. */
  onAccent: string;
  status: "light" | "dark";
  fs: (size: number) => number;
  font: { fontFamily?: string };
};

export type ShellChrome = {
  bg: string;
  fg: string;
  muted: string;
  surface: string;
  border: string;
  promo: string;
  iconTile: string;
  accent: string;
  onAccent: string;
  status: "light" | "dark";
};

export const SHELL_LIGHT: ShellChrome = {
  bg: SHELL_COLORS_LIGHT.background,
  fg: SHELL_COLORS_LIGHT.primaryText,
  muted: SHELL_COLORS_LIGHT.secondaryText,
  surface: SHELL_COLORS_LIGHT.background,
  border: SHELL_COLORS_LIGHT.border,
  promo: SHELL_COLORS_LIGHT.secondarySurface,
  iconTile: SHELL_COLORS_LIGHT.secondarySurface,
  accent: SHELL_COLORS_LIGHT.primaryText,
  onAccent: "#FFFFFF",
  status: "dark",
};

function onAccentFor(status: "light" | "dark"): string {
  return status === "light" ? "#111111" : "#FFFFFF";
}

export function shellChrome(pal: ShellTheme): ShellChrome {
  return {
    bg: pal.bg,
    fg: pal.fg,
    muted: pal.muted,
    surface: pal.card,
    border: pal.border,
    promo: pal.iconTile,
    iconTile: pal.iconTile,
    accent: pal.accent,
    onAccent: pal.onAccent,
    status: pal.status,
  };
}

export function useShellTheme(): ShellTheme {
  const shellCtx = useContext(AppShellContext);
  const morph = useMorphAppearance();
  const isMorph = shellCtx?.shell === "morph";
  const pal = morph.colors;
  return {
    morph: isMorph,
    bg: pal.bg,
    fg: pal.fg,
    muted: pal.muted,
    surface: pal.card,
    card: pal.card,
    border: pal.line,
    accent: pal.accent,
    iconTile: pal.iconTile,
    destructive: pal.destructive,
    onAccent: onAccentFor(pal.status),
    status: pal.status,
    fs: isMorph ? morph.fs : (size) => size,
    font: appFontRegular,
  };
}
