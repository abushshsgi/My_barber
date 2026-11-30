import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  dataConfidenceLevel,
  explainProvenance,
  parseHairAnalysisIntel,
  type IngredientResolutionPayload,
} from "../../../../../packages/shared/src/hair-advisor-intelligence";
import type { HairAnalysis } from "@/lib/api/hair-advisor";

export function HairAdvisorDataQualityBanner({
  analysis,
  catalogTier,
}: {
  analysis: HairAnalysis | null | undefined;
  catalogTier?: string;
}) {
  const { t } = useTranslation();
  const intel = parseHairAnalysisIntel(analysis?.result as Record<string, unknown>);
  const tier = catalogTier || intel.catalog_tier || "provisional";
  const unknownCount =
    intel.uncertainty?.unknown_ingredient_count ?? intel.ingredient_resolution?.unknown_count ?? 0;
  const confidence = dataConfidenceLevel(analysis?.data_confidence, intel.uncertainty);
  return (
    <section className="mb-4 space-y-2 rounded-[20px] border border-[#E8E8EB] bg-[#FAFAFA] p-4">
      <div className="flex flex-wrap gap-2">
        <Pill>
          {tier === "verified" ? t("hairAdvisor.badgeVerified") : t("hairAdvisor.badgeUnverified")}
        </Pill>
        <Pill>
          {confidence === "high"
            ? t("hairAdvisor.confidenceHigh")
            : t("hairAdvisor.confidenceLimited")}
        </Pill>
        {unknownCount > 0 ? (
          <Pill>{t("hairAdvisor.intel.unknownIngredients", { count: unknownCount })}</Pill>
        ) : null}
      </div>
      <p className="text-sm text-[#52525B]">
        {intel.disclaimer_uz ||
          (tier === "verified"
            ? t("hairAdvisor.disclaimerVerified")
            : t("hairAdvisor.disclaimerProvisional"))}
      </p>
    </section>
  );
}

export function HairAdvisorExplanationProvenance({
  analysis,
}: {
  analysis: HairAnalysis | null | undefined;
}) {
  const { t } = useTranslation();
  if (!analysis) return null;
  const intel = parseHairAnalysisIntel(analysis.result as Record<string, unknown>);
  const provider = (analysis.result?.explanation as { provider?: string } | undefined)?.provider;
  const prov = explainProvenance(intel, provider);
  const label =
    prov === "ai_live"
      ? t("hairAdvisor.intel.labelAiInterpretation")
      : prov === "ai_mock"
        ? t("hairAdvisor.intel.labelMockExplanation")
        : t("hairAdvisor.intel.labelDeterministic");
  return <p className="mt-2 text-xs text-[#71717A]">{label}</p>;
}

export function HairAdvisorResolutionLegend({
  resolution,
}: {
  resolution?: IngredientResolutionPayload;
}) {
  const { t } = useTranslation();
  if (!resolution?.tokens.length) return null;
  return (
    <p className="text-xs text-[#71717A]">
      {t("hairAdvisor.intel.resolutionSummary", {
        known: resolution.known_count,
        unknown: resolution.unknown_count,
      })}
    </p>
  );
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#52525B] ring-1 ring-[#E8E8EB]">
      {children}
    </span>
  );
}
