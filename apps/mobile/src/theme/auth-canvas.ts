/**
 * Auth screens stay on a locked light canvas so Morph dark mode
 * cannot invert the login against the product reference.
 */
export const AUTH_CANVAS = {
  bg: "#FFFFFF",
  field: "#F5F5F5",
  fg: "#111111",
  muted: "#6B7280",
  border: "#E5E7EB",
  line: "#E5E7EB",
  card: "#FFFFFF",
  accent: "#3976E8",
  onAccent: "#FFFFFF",
  destructive: "#DC2626",
} as const;