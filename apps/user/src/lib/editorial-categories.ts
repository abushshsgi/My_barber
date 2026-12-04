import type { SeoLocale } from "@/seo/constants";

export const EDITORIAL_CATEGORY_LABELS: Record<string, Record<SeoLocale, string>> = {
  "mysaloon-news": { uz: "MySaloon yangiliklari", ru: "Новости MySaloon", en: "MySaloon News" },
  "product-updates": {
    uz: "Mahsulot yangilanishlari",
    ru: "Обновления продукта",
    en: "Product Updates",
  },
  "ai-research": { uz: "AI va tadqiqot", ru: "AI и исследования", en: "AI & Research" },
  "hair-care": { uz: "Soch parvarishi", ru: "Уход за волосами", en: "Hair Care" },
  hairstyles: { uz: "Soch turmaklari", ru: "Причёски", en: "Hairstyles" },
  "beauty-trends": { uz: "Go'zallik trendlari", ru: "Тренды красоты", en: "Beauty & Trends" },
  business: { uz: "Biznes", ru: "Бизнес", en: "Business" },
  guides: { uz: "Qo'llanmalar", ru: "Руководства", en: "Guides" },
  engineering: { uz: "Muhandislik", ru: "Инженерия", en: "Engineering" },
  "customer-stories": { uz: "Mijozlar hikoyalari", ru: "Истории клиентов", en: "Customer Stories" },
  "morf-ai": { uz: "Morf AI", ru: "Morf AI", en: "Morf AI" },
  styles: { uz: "Soch turmagi", ru: "Стрижки", en: "Haircuts" },
  "hair-advisor": { uz: "Tarkib", ru: "Состав", en: "Ingredients" },
};

export function editorialCategoryLabel(locale: SeoLocale, slug: string): string {
  return EDITORIAL_CATEGORY_LABELS[slug]?.[locale] || slug;
}
