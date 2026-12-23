import type { MorphChatLimits } from "../api/ai";
import type { SubscriptionUsage } from "../api/subscriptions";

export type AiChatGaugeState = {
  unknown: boolean;
  unlimited: boolean;
  zeroEntitlement: boolean;
  exhausted: boolean;
  overage: boolean;
  used: number | null;
  limit: number;
  progressPct: number;
  displayPct: number;
  statusKey:
    | "chat.settings.gaugeStatusUsed"
    | "chat.settings.gaugeStatusExhausted"
    | "chat.settings.gaugeStatusUnlimited"
    | "chat.settings.gaugeStatusUnknown"
    | "chat.settings.gaugeStatusNotIncluded";
};

function finite(v: number | null | undefined): number | null {
  if (v == null || Number.isNaN(v)) return null;
  return v;
}

function resolveTokenFields(
  usage: SubscriptionUsage | null | undefined,
  chatLimits: MorphChatLimits | null,
): {
  limit: number;
  used: number | null;
  unlimited: boolean;
  overage: number;
} {
  const limitFromChat =
    chatLimits?.token_limit && chatLimits.token_limit > 0 ? chatLimits.token_limit : 0;
  const limitFromUsage =
    usage?.morph_chat_tokens_limit && usage.morph_chat_tokens_limit > 0
      ? usage.morph_chat_tokens_limit
      : 0;
  const limitFromDaily =
    chatLimits?.daily_limit && chatLimits.daily_limit > 0 ? chatLimits.daily_limit : 0;
  const limit = limitFromChat || limitFromUsage || limitFromDaily;

  const used =
    finite(chatLimits?.token_used) ??
    finite(usage?.morph_chat_tokens_used) ??
    finite(chatLimits?.daily_used);

  const unlimited = Boolean(
    chatLimits?.token_unlimited || usage?.morph_chat_tokens_unlimited || limit <= 0,
  );
  const overage =
    limit > 0 && used != null ? Math.max(0, used - limit) : 0;

  return { limit, used, unlimited, overage };
}

export function resolveAiChatGaugeState(
  usage: SubscriptionUsage | null | undefined,
  chatLimits: MorphChatLimits | null,
  loading: boolean,
): AiChatGaugeState {
  if (loading && !usage && !chatLimits) {
    return {
      unknown: true,
      unlimited: false,
      zeroEntitlement: false,
      exhausted: false,
      overage: false,
      used: null,
      limit: 0,
      progressPct: 0,
      displayPct: 0,
      statusKey: "chat.settings.gaugeStatusUnknown",
    };
  }

  const { limit, used, unlimited, overage } = resolveTokenFields(usage, chatLimits);

  if (unlimited) {
    return {
      unknown: false,
      unlimited: true,
      zeroEntitlement: false,
      exhausted: false,
      overage: false,
      used,
      limit,
      progressPct: 0,
      displayPct: 0,
      statusKey: "chat.settings.gaugeStatusUnlimited",
    };
  }

  if (limit <= 0 && (used == null || used <= 0)) {
    return {
      unknown: false,
      unlimited: false,
      zeroEntitlement: true,
      exhausted: false,
      overage: false,
      used,
      limit: 0,
      progressPct: 0,
      displayPct: 0,
      statusKey: "chat.settings.gaugeStatusNotIncluded",
    };
  }

  if (used == null) {
    return {
      unknown: true,
      unlimited: false,
      zeroEntitlement: false,
      exhausted: false,
      overage: false,
      used: null,
      limit,
      progressPct: 0,
      displayPct: 0,
      statusKey: "chat.settings.gaugeStatusUnknown",
    };
  }

  const safeLimit = limit > 0 ? limit : 1;
  const rawPct = Math.round((used / safeLimit) * 100);
  const progressPct = Math.max(0, Math.min(100, rawPct));
  const remaining =
    finite(chatLimits?.token_remaining) ??
    finite(usage?.morph_chat_tokens_remaining) ??
    finite(chatLimits?.daily_remaining);
  const exhausted =
    overage > 0 || (remaining != null ? remaining <= 0 : progressPct >= 100);

  return {
    unknown: false,
    unlimited: false,
    zeroEntitlement: false,
    exhausted,
    overage: overage > 0,
    used,
    limit,
    progressPct,
    displayPct: exhausted ? Math.max(progressPct, 100) : progressPct,
    statusKey: exhausted
      ? "chat.settings.gaugeStatusExhausted"
      : "chat.settings.gaugeStatusUsed",
  };
}