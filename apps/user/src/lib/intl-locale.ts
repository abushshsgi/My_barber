const INTL_LOCALE_BY_LANG = {
  uz: "uz-UZ",
  ru: "ru-RU",
  en: "en-GB",
} as const;

/** i18n tilidan sana/vaqt formatlash uchun BCP 47 locale; en-GB — 24 soatlik vaqt saqlansin. */
export function intlLocale(lang: string | undefined | null): string {
  const base = (lang ?? "uz").slice(0, 2).toLowerCase();
  return INTL_LOCALE_BY_LANG[base as keyof typeof INTL_LOCALE_BY_LANG] ?? INTL_LOCALE_BY_LANG.uz;
}
