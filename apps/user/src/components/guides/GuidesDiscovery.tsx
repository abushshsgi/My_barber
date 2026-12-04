import { BlogDiscovery } from "@/components/blog/BlogDiscovery";
import type { SeoLocale } from "@/seo/constants";

export function GuidesDiscovery({ locale }: { locale: SeoLocale }) {
  return <BlogDiscovery locale={locale} surface="guides" />;
}

export type { GuideCard } from "@/lib/guide-discovery";
export { guideCategories, rankGuides, normalizeGuideQuery } from "@/lib/guide-discovery";
