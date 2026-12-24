/** Base spacing scale (dp, before responsive scaling). */
export const SPACING = {
  micro: 4,
  compact: 8,
  iconText: 12,
  screen: 16,
  comfortable: 20,
  section: 26,
} as const;

export const COMPONENT_DIMENSIONS = {
  /** Minimum touch height for list / settings rows. */
  compactListRowTouch: 48,
  /** Circular header controls (back, close) — visual size. */
  smallIconButtonVisual: 36,
  headerBar: 56,
  standardButton: 52,
  buttonRadiusLg: 14,
  inputFieldMin: 48,
  inputRadius: 12,
  settingsGroupRadius: 16,
} as const;

export const MOTION = {
  /** Press feedback duration (ms). */
  press: 120,
} as const;

export const SHELL_COLORS_LIGHT = {
  background: "#FFFFFF",
  primaryText: "#111111",
  secondaryText: "#71717A",
  border: "#EEEEEE",
  secondarySurface: "#F5F5F5",
} as const;

export const MOBILE_COLORS_LIGHT = {
  ...SHELL_COLORS_LIGHT,
  surface: "#FFFFFF",
  destructive: "#DC2626",
} as const;

export const MOBILE_COLORS_DARK = {
  background: "#101010",
  primaryText: "#FAFAFA",
  secondaryText: "#A1A1AA",
  border: "#292929",
  secondarySurface: "#171717",
  surface: "#101010",
  destructive: "#F87171",
} as const;
