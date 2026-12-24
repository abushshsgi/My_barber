/** Semantic Lucide icon sizes (dp). */
export const ICON_SIZES = {
  micro: 12,
  inline: 14,
  chevron: 16,
  buttonSecondary: 16,
  button: 18,
  settings: 20,
  settingsRow: 20,
  settingsHeader: 20,
  header: 22,
  navigation: 24,
  feature: 28,
  emptyState: 40,
} as const;

export type IconSizeToken = keyof typeof ICON_SIZES;

export const ICON_STROKES = {
  ui: 1.8,
  chevron: 2,
  emptyState: 1.5,
} as const;

export type IconStrokeToken = keyof typeof ICON_STROKES;
