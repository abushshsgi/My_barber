import {
  formatUzs,
  isPlanUpgrade,
  type SubscriptionMe,
  type SubscriptionPlan,
} from "../api/subscriptions";
import { pickPlanName } from "./plan-labels";

export type UpgradeFloatingCardState =
  | { mode: "loading" }
  | { mode: "error" }
  | { mode: "empty" }
  | {
      mode: "upgrade";
      plan: SubscriptionPlan;
      priceLine: string;
      accessibilityLabel: string;
    }
  | {
      mode: "manage";
      planName: string;
      accessibilityLabel: string;
    };

function effectivePlanCode(me: SubscriptionMe | null): string {
  if (!me) return "free";
  return (me.current_plan_code || me.subscription?.plan_code || "free").toLowerCase();
}

function planFromCatalog(plans: SubscriptionPlan[], code: string): SubscriptionPlan | null {
  return plans.find((p) => p.code === code) ?? null;
}

function billingSuffix(plan: SubscriptionPlan, t: TranslateFn): string {
  const days = plan.period_days ?? 30;
  if (days >= 360) return t("chat.settings.billingPerYear");
  if (days >= 28) return t("chat.settings.billingPerMonth");
  return t("morph.paywall.periodHint", { count: days });
}

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

export function resolveUpgradeFloatingCard(
  me: SubscriptionMe | null,
  plans: SubscriptionPlan[],
  lang: string | undefined,
  t: TranslateFn,
  loading: boolean,
  error: boolean,
): UpgradeFloatingCardState {
  if (loading && !me) return { mode: "loading" };
  if (error && !me) return { mode: "error" };

  const currentCode = effectivePlanCode(me);
  const currentPlan =
    me?.current_plan ??
    planFromCatalog(plans, currentCode) ??
    (currentCode === "free"
      ? ({
          code: "free",
          name_uz: "Free",
          name_ru: "Free",
          name_en: "Free",
          price_uzs: 0,
          period_days: 0,
          morph_ai_monthly: 0,
          morph_studio_monthly: 0,
          family_members_max: 0,
          family_unlimited: false,
          morph_care: false,
          sort_order: 0,
          highlight: false,
          badge: "free",
          features: [],
        } satisfies SubscriptionPlan)
      : null);

  const currentName = currentPlan ? pickPlanName(currentPlan, lang) : currentCode;

  const purchasable = plans.filter((p) => p.code !== "free" && p.purchasable !== false);
  const upgradeCode = me?.upgrade?.plan_code;
  const recommended =
    (upgradeCode ? purchasable.find((p) => p.code === upgradeCode) : null) ??
    purchasable
      .filter((p) => isPlanUpgrade(p.code, currentCode))
      .sort((a, b) => a.sort_order - b.sort_order)[0] ??
    null;

  if (!recommended) {
    return {
      mode: "manage",
      planName: currentName,
      accessibilityLabel: t("chat.settings.manageSubscriptionA11y", { plan: currentName }),
    };
  }

  const price = formatUzs(recommended.price_uzs);
  const suffix = billingSuffix(recommended, t);
  const planName = pickPlanName(recommended, lang);
  return {
    mode: "upgrade",
    plan: recommended,
    priceLine: `${price}${suffix}`,
    accessibilityLabel: t("chat.settings.upgradePlanA11y", {
      plan: planName,
      price: price,
    }),
  };
}

export function localizedCurrentPlanName(
  me: SubscriptionMe | null,
  plans: SubscriptionPlan[],
  lang: string | undefined,
): string | null {
  if (!me) return null;
  const code = effectivePlanCode(me);
  const plan = me.current_plan ?? planFromCatalog(plans, code);
  if (plan) return pickPlanName(plan, lang);
  if (code === "free") return null;
  return code;
}