import { resolveUpgradeFloatingCard } from "../subscription-upgrade-recommendation";
import type { SubscriptionMe, SubscriptionPlan } from "../../api/subscriptions";

// recommend_upgrade_plan is backend-only — frontend tests use resolveUpgradeFloatingCard.

const plans: SubscriptionPlan[] = [
  {
    code: "starter",
    name_uz: "Starter",
    name_ru: "Starter",
    name_en: "Starter",
    price_uzs: 9990,
    period_days: 30,
    morph_ai_monthly: 5,
    morph_studio_monthly: 0,
    morph_chat_tokens_monthly: 50000,
    family_members_max: 0,
    family_unlimited: false,
    morph_care: false,
    badge: "basic",
    sort_order: 1,
    highlight: false,
    features: [],
  },
  {
    code: "plus",
    name_uz: "Plus",
    name_ru: "Plus",
    name_en: "Plus",
    price_uzs: 29990,
    period_days: 30,
    morph_ai_monthly: 20,
    morph_studio_monthly: 30,
    morph_chat_tokens_monthly: 150000,
    family_members_max: 2,
    family_unlimited: false,
    morph_care: true,
    badge: "plus",
    sort_order: 2,
    highlight: true,
    features: [],
  },
  {
    code: "pro",
    name_uz: "Pro",
    name_ru: "Pro",
    name_en: "Pro",
    price_uzs: 69990,
    period_days: 365,
    morph_ai_monthly: 100,
    morph_studio_monthly: 150,
    morph_chat_tokens_monthly: 500000,
    family_members_max: null,
    family_unlimited: true,
    morph_care: true,
    badge: "pro",
    sort_order: 3,
    highlight: false,
    features: [],
  },
];

const t = (key: string) => key;

describe("resolveUpgradeFloatingCard", () => {
  it("recommends nearest higher plan for free users", () => {
    const me: SubscriptionMe = {
      has_active: false,
      subscription: null,
      usage: {
        morph_ai_used: 0,
        morph_ai_limit: 1,
        morph_ai_remaining: 1,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
      },
      badge: null,
      morph_care: false,
      current_plan_code: "free",
      upgrade: { plan_code: "starter" },
    };
    const state = resolveUpgradeFloatingCard(me, plans, "uz", t, false, false);
    expect(state.mode).toBe("upgrade");
    if (state.mode === "upgrade") expect(state.plan.code).toBe("starter");
  });

  it("recommends plus for starter subscribers", () => {
    const me: SubscriptionMe = {
      has_active: true,
      subscription: null,
      usage: {
        morph_ai_used: 0,
        morph_ai_limit: 5,
        morph_ai_remaining: 5,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
      },
      badge: "basic",
      morph_care: false,
      current_plan_code: "starter",
      upgrade: { plan_code: "plus" },
    };
    const state = resolveUpgradeFloatingCard(me, plans, "en", t, false, false);
    expect(state.mode).toBe("upgrade");
    if (state.mode === "upgrade") expect(state.plan.code).toBe("plus");
  });

  it("shows manage mode on highest tier", () => {
    const me: SubscriptionMe = {
      has_active: true,
      subscription: null,
      usage: {
        morph_ai_used: 0,
        morph_ai_limit: 100,
        morph_ai_remaining: 100,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
      },
      badge: "pro",
      morph_care: true,
      current_plan_code: "pro",
      current_plan: plans[2],
      upgrade: null,
    };
    const state = resolveUpgradeFloatingCard(me, plans, "uz", t, false, false);
    expect(state.mode).toBe("manage");
  });

  it("excludes disabled catalog entries", () => {
    const me: SubscriptionMe = {
      has_active: false,
      subscription: null,
      usage: {
        morph_ai_used: 0,
        morph_ai_limit: 1,
        morph_ai_remaining: 1,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
      },
      badge: null,
      morph_care: false,
      current_plan_code: "free",
      upgrade: { plan_code: "starter" },
    };
    const gated = plans.map((p) =>
      p.code === "starter" ? { ...p, purchasable: false } : p,
    );
    const state = resolveUpgradeFloatingCard(me, gated, "uz", t, false, false);
    expect(state.mode).toBe("upgrade");
    if (state.mode === "upgrade") expect(state.plan.code).toBe("plus");
  });

  it("handles empty purchasable catalog with manage fallback", () => {
    const me: SubscriptionMe = {
      has_active: true,
      subscription: null,
      usage: {
        morph_ai_used: 0,
        morph_ai_limit: 5,
        morph_ai_remaining: 5,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
      },
      badge: "basic",
      morph_care: false,
      current_plan_code: "starter",
      current_plan: plans[0],
      upgrade: null,
    };
    const state = resolveUpgradeFloatingCard(
      me,
      plans.map((p) => ({ ...p, purchasable: false })),
      "uz",
      t,
      false,
      false,
    );
    expect(state.mode).toBe("manage");
  });

  it("formats annual billing suffix for 365-day plans", () => {
    const me: SubscriptionMe = {
      has_active: true,
      subscription: null,
      usage: {
        morph_ai_used: 0,
        morph_ai_limit: 20,
        morph_ai_remaining: 20,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
      },
      badge: "plus",
      morph_care: true,
      current_plan_code: "plus",
      upgrade: { plan_code: "pro" },
    };
    const state = resolveUpgradeFloatingCard(me, plans, "uz", t, false, false);
    expect(state.mode).toBe("upgrade");
    if (state.mode === "upgrade") {
      expect(state.priceLine).toContain("chat.settings.billingPerYear");
    }
  });
});