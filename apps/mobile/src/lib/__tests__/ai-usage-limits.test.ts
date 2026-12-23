import { buildAiUsageFeatureRows } from "../ai-usage-limits";
import type { MorphChatLimits } from "../../api/ai";
import type { SubscriptionMe } from "../../api/subscriptions";

const baseMe: SubscriptionMe = {
  has_active: true,
  subscription: null,
  usage: {
    morph_ai_used: 2,
    morph_ai_limit: 20,
    morph_ai_remaining: 18,
    morph_studio_used: 0,
    morph_studio_limit: 30,
    morph_studio_remaining: 30,
    morph_chat_tokens_used: 1000,
    morph_chat_tokens_limit: 150000,
    morph_chat_tokens_remaining: 149000,
    morph_chat_tokens_period: "month",
  },
  badge: "plus",
  morph_care: true,
};

describe("buildAiUsageFeatureRows", () => {
  it("returns try-on, studio, and chat when limits exist", () => {
    const rows = buildAiUsageFeatureRows(baseMe, null);
    expect(rows.map((r) => r.id)).toEqual(["try_on", "studio", "chat"]);
    const chat = rows.find((r) => r.id === "chat");
    expect(chat?.progressPct).toBe(1);
    expect(chat?.remaining).toBe(149000);
  });

  it("prefers chat token snapshot over subscription usage", () => {
    const limits: MorphChatLimits = {
      period: "month",
      token_limit: 50000,
      token_used: 25000,
      token_remaining: 25000,
      daily_limit: 50000,
      daily_used: 25000,
      daily_remaining: 25000,
    };
    const rows = buildAiUsageFeatureRows(baseMe, limits);
    const chat = rows.find((r) => r.id === "chat");
    expect(chat?.limit).toBe(50000);
    expect(chat?.used).toBe(25000);
    expect(chat?.progressPct).toBe(50);
  });

  it("does not fabricate try-on row when quota is absent", () => {
    const me: SubscriptionMe = {
      ...baseMe,
      usage: {
        ...baseMe.usage,
        morph_ai_used: 0,
        morph_ai_limit: 0,
        morph_ai_remaining: 0,
      },
      access: { morph_ai_allowed: false, reason: null, message: null },
    };
    const rows = buildAiUsageFeatureRows(me, null);
    expect(rows.find((r) => r.id === "try_on")).toBeUndefined();
  });

  it("surfaces reserved try-on in remaining accounting", () => {
    const me: SubscriptionMe = {
      ...baseMe,
      usage: {
        ...baseMe.usage,
        morph_ai_used: 0,
        morph_ai_limit: 1,
        morph_ai_remaining: 0,
        morph_ai_reserved: 1,
      },
    };
    const row = buildAiUsageFeatureRows(me, null).find((r) => r.id === "try_on");
    expect(row?.remaining).toBe(0);
    expect(row?.reserved).toBe(1);
  });
});