import { useTranslation } from "react-i18next";
import { parseProductComparison } from "../../../../../packages/shared/src/hair-advisor-intelligence";
import type { ProductComparisonResult } from "@/lib/api/hair-advisor";

type Props = {
  open: boolean;
  onClose: () => void;
  compareId: string;
  onCompareIdChange: (v: string) => void;
  catalogOptions?: Array<{ id: number; name: string; brand: string }>;
  onSubmit: () => void;
  busy?: boolean;
  lastResult?: ProductComparisonResult | null;
};

export function HairAdvisorCompareSheet(p: Props) {
  const { t } = useTranslation();
  if (!p.open) return null;
  const parsed = p.lastResult ? parseProductComparison(p.lastResult.result) : null;
  return (
    <dialog
      open
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
    >
      <div className="w-full max-w-md rounded-[20px] bg-white p-5">
        <p className="text-lg font-bold">{t("hairAdvisor.compareTitle")}</p>
        <p className="text-sm text-[#71717A]">{t("hairAdvisor.intel.compareHonestNote")}</p>
        <input
          className="mt-3 w-full rounded-xl border border-[#E8E8EB] px-3 py-2 text-sm"
          value={p.compareId}
          onChange={(e) => p.onCompareIdChange(e.target.value)}
          placeholder={t("hairAdvisor.comparePlaceholder")}
          list="ha2-compare-list"
        />
        <datalist id="ha2-compare-list">
          {(p.catalogOptions ?? []).slice(0, 12).map((row) => (
            <option key={row.id} value={String(row.id)}>
              {row.brand} {row.name}
            </option>
          ))}
        </datalist>
        {parsed?.data_quality_note ? (
          <p className="mt-2 text-xs text-[#92400E]">{parsed.data_quality_note}</p>
        ) : null}
        {parsed?.summary_uz ? <p className="mt-2 text-sm">{parsed.summary_uz}</p> : null}
        <button
          type="button"
          disabled={p.busy}
          className="mt-3 w-full rounded-xl bg-[#111111] py-2.5 text-sm font-semibold text-white"
          onClick={p.onSubmit}
        >
          {t("hairAdvisor.compareRun")}
        </button>
        <button
          type="button"
          className="mt-2 w-full py-2 text-sm text-[#71717A]"
          onClick={p.onClose}
        >
          {t("common.cancel")}
        </button>
      </div>
    </dialog>
  );
}
