import { Platform } from "react-native";

/** Inter face names from @expo-google-fonts/inter (local bundles, no runtime CDN). */
export const INTER_FONT = {
  400: "Inter_400Regular",
  500: "Inter_500Medium",
  600: "Inter_600SemiBold",
  700: "Inter_700Bold",
} as const;

export function interFontFamilyForWeight(weight: number): string {
  if (weight >= 700) return INTER_FONT[700];
  if (weight >= 600) return INTER_FONT[600];
  if (weight >= 500) return INTER_FONT[500];
  return INTER_FONT[400];
}

export const appFontFallback = Platform.select({
  ios: "System",
  web: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  default: "sans-serif",
});

export const appFontRegular = { fontFamily: INTER_FONT[400] } as const;
export const appFontMedium = { fontFamily: INTER_FONT[500] } as const;
export const appFontSemibold = { fontFamily: INTER_FONT[600] } as const;
export const appFontBold = { fontFamily: INTER_FONT[700] } as const;

/** @deprecated Use appFontRegular or AppText — kept for gradual migration. */
export const morphFont = appFontRegular;
export const MORPH_FONT = INTER_FONT[400];