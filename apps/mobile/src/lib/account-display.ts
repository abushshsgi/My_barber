const SYNTHETIC_EMAIL = /@phone\.mysaloon\.local$/i;

/** Hide placeholder auth emails; show real address or localized fallback. */
export function formatAccountEmail(
  raw: string | null | undefined,
  emptyLabel: string,
): string {
  const value = (raw ?? "").trim();
  if (!value) return emptyLabel;
  if (SYNTHETIC_EMAIL.test(value)) return "";
  return value;
}

export function isSyntheticAccountEmail(raw: string | null | undefined): boolean {
  const value = (raw ?? "").trim();
  return !value || SYNTHETIC_EMAIL.test(value);
}