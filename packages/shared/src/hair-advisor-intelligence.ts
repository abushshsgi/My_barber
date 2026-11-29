/** Parsed Hair Advisor analysis intelligence (backend result JSON). */

export type HairAdvisorLocale = "uz" | "ru" | "en";

export type IngredientResolutionToken = {
  source_text: string;
  canonical_key: string;
  inci_name: string;
  resolution: "known" | "unknown";
  ingredient_id: number | null;
};

export type IngredientResolutionPayload = {
  tokens: IngredientResolutionToken[];
  unknown: string[];
  known_count: number;
  unknown_count: number;
};

export type HairAnalysisUncertainty = {
  unknown_ingredient_count?: number;
  data_confidence?: string;
};

export type HairAiOperationMeta = {
  provider?: string;
  prompt_version?: string;
  model?: string;
  latency_ms?: number;
};

export type HairAnalysisIntel = {
  ingredient_resolution?: IngredientResolutionPayload;
  uncertainty?: HairAnalysisUncertainty;
  verified_facts?: Record<string, unknown>;
  generated_explanation?: boolean;
  ai_operation?: HairAiOperationMeta;
  disclaimer_uz?: string;
  catalog_tier?: string;
  limitations?: string[];
};

export type ExplanationProvenance = "ai_live" | "ai_mock" | "deterministic" | "unknown";

export type ProductComparisonPayload = {
  products?: Array<{
    care_product_id?: number;
    name?: string;
    brand?: string;
    recommendation?: string;
    ingredient_count?: number;
  }>;
  summary_uz?: string;
  data_quality_note?: string;
  limitations?: string[];
};

export function parseHairAnalysisIntel(result: Record<string, unknown> | undefined | null): HairAnalysisIntel {
  if (!result || typeof result !== "object") return {};
  const intel: HairAnalysisIntel = {
    catalog_tier: typeof result.catalog_tier === "string" ? result.catalog_tier : undefined,
    disclaimer_uz: typeof result.disclaimer_uz === "string" ? result.disclaimer_uz : undefined,
    generated_explanation: result.generated_explanation === true,
    limitations: Array.isArray(result.limitations) ? result.limitations.map(String) : undefined,
    verified_facts:
      result.verified_facts && typeof result.verified_facts === "object"
        ? (result.verified_facts as Record<string, unknown>)
        : undefined,
  };
  if (result.uncertainty && typeof result.uncertainty === "object") {
    intel.uncertainty = result.uncertainty as HairAnalysisUncertainty;
  }
  if (result.ai_operation && typeof result.ai_operation === "object") {
    intel.ai_operation = result.ai_operation as HairAiOperationMeta;
  }
  const resolution = result.ingredient_resolution;
  if (resolution && typeof resolution === "object") {
    const r = resolution as Record<string, unknown>;
    intel.ingredient_resolution = {
      tokens: Array.isArray(r.tokens) ? (r.tokens as IngredientResolutionToken[]) : [],
      unknown: Array.isArray(r.unknown) ? r.unknown.map(String) : [],
      known_count: Number(r.known_count) || 0,
      unknown_count: Number(r.unknown_count) || 0,
    };
  }
  return intel;
}

export function resolutionBySourceText(
  resolution: IngredientResolutionPayload | undefined,
): Map<string, IngredientResolutionToken> {
  const map = new Map<string, IngredientResolutionToken>();
  if (!resolution) return map;
  for (const row of resolution.tokens) {
    const key = row.source_text.trim().toLowerCase();
    if (key) map.set(key, row);
  }
  return map;
}

export function explainProvenance(
  intel: HairAnalysisIntel,
  explanationProvider?: string,
): ExplanationProvenance {
  const provider = (explanationProvider || intel.ai_operation?.provider || "").toLowerCase();
  if (provider === "gemini") return "ai_live";
  if (provider === "mock") return "ai_mock";
  if (provider === "deterministic" || intel.generated_explanation === false) return "deterministic";
  return "unknown";
}

export function dataConfidenceLevel(
  analysisConfidence: string | undefined,
  uncertainty: HairAnalysisUncertainty | undefined,
): "high" | "medium" | "low" {
  const raw = (uncertainty?.data_confidence || analysisConfidence || "").toLowerCase();
  if (raw === "high") return "high";
  if (raw === "medium" || raw === "moderate") return "medium";
  return "low";
}

export function ingredientDisplayName(
  locale: HairAdvisorLocale,
  inci: string,
  multilingualNames?: Record<string, string> | null,
): string {
  const names = multilingualNames ?? {};
  const localized = names[locale] || names.en || names.ru || names.uz;
  return (localized && localized.trim()) || inci;
}

export function parseProductComparison(result: Record<string, unknown> | undefined | null): ProductComparisonPayload {
  if (!result || typeof result !== "object") return {};
  return {
    products: Array.isArray(result.products) ? (result.products as ProductComparisonPayload["products"]) : undefined,
    summary_uz: typeof result.summary_uz === "string" ? result.summary_uz : undefined,
    data_quality_note: typeof result.data_quality_note === "string" ? result.data_quality_note : undefined,
    limitations: Array.isArray(result.limitations) ? result.limitations.map(String) : undefined,
  };
}
