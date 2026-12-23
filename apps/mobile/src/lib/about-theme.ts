import { useMorphAppearance } from "./MorphAppearanceContext";
import { INTER_FONT } from "../theme/app-font";

/** Variant 01 — minimal native About palette (centralized). */
export const ABOUT_LIGHT = {
  bg: "#FFFFFF",
  surface: "#F5F5F7",
  fg: "#111111",
  muted: "#71717A",
  iconMuted: "#A1A1AA",
  divider: "#EAEAEA",
  buttonBg: "#111111",
  buttonFg: "#FFFFFF",
} as const;

export const ABOUT_DARK = {
  bg: "#101010",
  surface: "#1A1A1A",
  fg: "#FAFAFA",
  muted: "#A1A1AA",
  iconMuted: "#A1A1AA",
  divider: "#27272A",
  buttonBg: "#FFFFFF",
  buttonFg: "#111111",
} as const;

export type AboutTheme = {
  bg: string;
  surface: string;
  fg: string;
  muted: string;
  iconMuted: string;
  divider: string;
  buttonBg: string;
  buttonFg: string;
};

/** Loaded via expo-font — same Inter files as the rest of the app. */
export const aboutFontFamily = INTER_FONT[400];

export function useAboutTheme(): AboutTheme {
  const { colors } = useMorphAppearance();
  return colors.theme === "dark" ? ABOUT_DARK : ABOUT_LIGHT;
}