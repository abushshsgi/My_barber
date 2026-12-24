import { ICON_SIZES, type IconSizeToken } from "@mybarber/shared/design-system";
import type { AppIconSize } from "./app-icons";

/** Documented literals allowed outside semantic tokens (specialized UI). */
export const ICON_SIZE_ALLOWLIST = new Set([10, 11, 12, 72]);

export type IconSizeLiteral = keyof typeof ICON_SIZES;

/** Map arbitrary px to nearest semantic Lucide size. */
export function iconSizeFromPx(px: number): AppIconSize {
  if (px <= 12) return "inline";
  if (px <= 14) return "inline";
  if (px <= 16) return "chevron";
  if (px <= 20) return "button";
  if (px <= 22) return "settings";
  if (px <= 24) return "header";
  if (px <= 28) return "feature";
  if (px <= 44) return "emptyState";
  if (ICON_SIZE_ALLOWLIST.has(px)) return px;
  return px;
}

export function isAllowedIconPx(px: number): boolean {
  const values = Object.values(ICON_SIZES) as number[];
  return values.includes(px) || ICON_SIZE_ALLOWLIST.has(px);
}

export function strokeVariantForIcon(name: string): "ui" | "chevron" | "emptyState" {
  if (name.includes("chevron") || name === "chevron-forward" || name === "chevron-back") {
    return "chevron";
  }
  return "ui";
}