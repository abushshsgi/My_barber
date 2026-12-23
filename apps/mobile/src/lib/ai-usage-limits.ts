import type { MorphChatLimits } from "../api/ai";
import type { SubscriptionMe, SubscriptionUsage } from "../api/subscriptions";
import type { AppIconName } from "./app-icons";
import { pickPlanName } from "./plan-labels";

export type AiUsageFeatureId = "try_on" | "studio" | "chat";

export type AiUsageFeatureRow = {
  id: AiUsageFeatureId;
  icon: AppIconName;
  nameKey: string;
  secondaryKey: string;
  used: number | null;
  limit: number;
  remaining: number | null;
  reserved?: number;
  resetAt?: string | null;
  exhausted: boolean;
  unlimited: boolean;
  notIncluded: boolean;
  unknown: boolean;
  progressPct: number | null;
};

function finiteOrNull(v: number | null | undefined): number | null {
  if (v == null || Number.isNaN(v)) return null;
  return v;
}

function progressFromUsage(used: number | null, limit: number): number | null {
  if (limit <= 0) return null;
  if (used == null) return null;
  return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
}

export function buildAiUsageFeatureRows(
  me: SubscriptionMe | null,
  chatLimits: MorphChatLimits | null,
): AiUsageFeatureRow[] {
  const usage: SubscriptionUsage | null = me?.usage ?? null;
  const rows: AiUsageFeatureRow[] = [];

  const aiLimit = usage?.morph_ai_limit ?? 0;
  const aiUsed = finiteOrNull(usage?.morph_ai_used ?? null);
  const aiRemaining = finiteOrNull(usage?.morph_ai_remaining ?? null);
  const aiReserved = finiteOrNull(usage?.morph_ai_reserved ?? null) ?? 0;
  const showTryOn =
    aiLimit > 0 ||
    (aiUsed ?? 0) > 0 ||
    aiReserved > 0 ||
    Boolean(me?.access?.free_tryon_available) ||
    (usage?.free_tryon_remaining ?? 0) > 0;

  if (showTryOn) {
    const notIncluded = aiLimit <= 0 && (aiUsed ?? 0) <= 0 && aiRemaining == null;
    rows.push({
      id: "try_on",
      icon: "scan",
      nameKey: "chat.settings.featureTryOn",
      secondaryKey: notIncluded
        ? "chat.settings.remainingNotIncluded"
        : "chat.settings.remainingGenerations",
      used: aiUsed,
      limit: aiLimit,
      remaining: aiRemaining,
      reserved: aiReserved > 0 ? aiReserved : undefined,
      exhausted: aiRemaining != null ? aiRemaining <= 0 : aiUsed != null && aiLimit > 0 && aiUsed >= aiLimit,
      unlimited: Boolean(usage?.morph_ai_unlimited),
      notIncluded,
      unknown: aiRemaining == null && aiUsed == null && aiLimit <= 0,
      progressPct: progressFromUsage(aiUsed, aiLimit),
    });
  }

  const studioLimit = usage?.morph_studio_limit ?? 0;
  const studioUsed = finiteOrNull(usage?.morph_studio_used ?? null);
  const studioRemaining = finiteOrNull(usage?.morph_studio_remaining ?? null);
  if (studioLimit > 0 || (studioUsed ?? 0) > 0 || studioRemaining != null) {
    const notIncluded = studioLimit <= 0 && (studioUsed ?? 0) <= 0;
    rows.push({
      id: "studio",
      icon: "image",
      nameKey: "chat.settings.featureStudio",
      secondaryKey: notIncluded
        ? "chat.settings.remainingNotIncluded"
        : "chat.settings.remainingGenerations",
      used: studioUsed,
      limit: studioLimit,
      remaining: studioRemaining,
      exhausted:
        studioRemaining != null
          ? studioRemaining <= 0
          : studioUsed != null && studioLimit > 0 && studioUsed >= studioLimit,
      unlimited: Boolean(usage?.morph_studio_unlimited),
      notIncluded,
      unknown: studioRemaining == null && studioUsed == null,
      progressPct: progressFromUsage(studioUsed, studioLimit),
    });
  }

  const tokenLimit =
    chatLimits?.token_limit && chatLimits.token_limit > 0
      ? chatLimits.token_limit
      : usage?.morph_chat_tokens_limit && usage.morph_chat_tokens_limit > 0
        ? usage.morph_chat_tokens_limit
        : chatLimits?.daily_limit && chatLimits.daily_limit > 0
          ? chatLimits.daily_limit
          : 0;

  const tokenUsed =
    chatLimits?.token_used != null
      ? chatLimits.token_used
      : usage?.morph_chat_tokens_used != null
        ? usage.morph_chat_tokens_used
        : chatLimits?.daily_used;

  const tokenRemaining =
    chatLimits?.token_remaining != null
      ? chatLimits.token_remaining
      : usage?.morph_chat_tokens_remaining != null
        ? usage.morph_chat_tokens_remaining
        : chatLimits?.daily_remaining;

  const tokenUnlimited =
    Boolean(chatLimits?.token_unlimited) ||
    Boolean(usage?.morph_chat_tokens_unlimited) ||
    tokenLimit <= 0;

  if (tokenLimit > 0 || (tokenUsed ?? 0) > 0 || tokenUnlimited) {
    const used = finiteOrNull(tokenUsed ?? null);
    const remaining = finiteOrNull(tokenRemaining ?? null);
    const notIncluded = !tokenUnlimited && tokenLimit <= 0 && (used ?? 0) <= 0;
    rows.push({
      id: "chat",
      icon: "chat",
      nameKey: "chat.settings.featureChat",
      secondaryKey: notIncluded
        ? "chat.settings.remainingNotIncluded"
        : "chat.settings.remainingTokens",
      used,
      limit: tokenLimit,
      remaining,
      resetAt:
        chatLimits?.reset_at ??
        chatLimits?.period_end ??
        usage?.morph_chat_tokens_period_end ??
        null,
      exhausted:
        remaining != null
          ? remaining <= 0
          : used != null && tokenLimit > 0 && used >= tokenLimit,
      unlimited: tokenUnlimited,
      notIncluded,
      unknown: used == null && remaining == null && tokenLimit <= 0,
      progressPct: tokenUnlimited ? null : progressFromUsage(used, tokenLimit),
    });
  }

  return rows;
}

export function subscriptionPlanLabelKey(me: SubscriptionMe | null): string {
  if (!me) return "chat.settings.planUnknown";
  const code = (me.current_plan_code || me.subscription?.plan_code || "starter").toLowerCase();
  if (code === "pro") return "chat.settings.planPro";
  if (code === "plus") return "chat.settings.planPlus";
  if (code === "starter") return "chat.settings.planStarter";
  if (code === "free") return "chat.settings.planFree";
  if (me.has_active) return "chat.settings.planActive";
  return "chat.settings.planFree";
}

export function subscriptionPlanDisplayName(
  me: SubscriptionMe | null,
  plans: Array<{ code: string; name_uz: string; name_ru?: string; name_en?: string }>,
  lang: string | undefined,
): string | null {
  return localizedPlanFromMe(me, plans, lang);
}

function localizedPlanFromMe(
  me: SubscriptionMe | null,
  plans: Array<{ code: string; name_uz: string; name_ru?: string; name_en?: string }>,
  lang: string | undefined,
): string | null {
  if (!me) return null;
  const code = (me.current_plan_code || me.subscription?.plan_code || "free").toLowerCase();
  const embedded = me.current_plan ?? me.subscription?.plan;
  if (embedded) return pickPlanName(embedded, lang);
  const fromCatalog = plans.find((p) => p.code === code);
  if (fromCatalog) return pickPlanName(fromCatalog, lang);
  return null;
}