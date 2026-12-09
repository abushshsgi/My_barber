/**
 * Auth screens stay on a locked light canvas so Morph dark mode
 * cannot invert the login against the product reference.
 */
export const AUTH_CANVAS = {
  bg: "#F6F3EE",
  beige: "#EDE7DF",
  field: "#EFE9E1",
  fg: "#111111",
  muted: "#8B8680",
  border: "#DDD6CC",
  line: "#E3DCD3",
  card: "#FFFFFF",
  onAccent: "#FFFFFF",
  destructive: "#DC2626",
} as const;
