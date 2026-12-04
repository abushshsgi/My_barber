import type { AdminContentArticleGroup } from "@/lib/admin-api";

const LOCALE_PREF = ["uz", "ru", "en"] as const;

export function pickArticleLocaleId(
  group: AdminContentArticleGroup,
  preferred: (typeof LOCALE_PREF)[number] = "uz",
): string | null {
  const order = [preferred, ...LOCALE_PREF.filter((l) => l !== preferred)];
  for (const loc of order) {
    const id = group.locales[loc]?.id;
    if (id) return id;
  }
  const first = Object.values(group.locales)[0];
  return first?.id ?? null;
}