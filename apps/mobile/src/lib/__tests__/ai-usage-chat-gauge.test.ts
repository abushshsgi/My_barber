import { resolveAiChatGaugeState } from "../ai-usage-chat-gauge";

describe("resolveAiChatGaugeState", () => {
  it("clamps gauge progress at 100 when tokens are over limit", () => {
    const state = resolveAiChatGaugeState(
      {
        morph_ai_used: 0,
        morph_ai_limit: 0,
        morph_ai_remaining: 0,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
        morph_chat_tokens_used: 12636,
        morph_chat_tokens_limit: 10000,
        morph_chat_tokens_remaining: 0,
      },
      null,
      false,
    );
    expect(state.progressPct).toBe(100);
    expect(state.overage).toBe(true);
    expect(state.used).toBe(12636);
  });

  it("returns unlimited state without faking 100 percent", () => {
    const state = resolveAiChatGaugeState(
      {
        morph_ai_used: 0,
        morph_ai_limit: 0,
        morph_ai_remaining: 0,
        morph_studio_used: 0,
        morph_studio_limit: 0,
        morph_studio_remaining: 0,
        morph_chat_tokens_used: 1200,
        morph_chat_tokens_limit: 0,
        morph_chat_tokens_remaining: 0,
        morph_chat_tokens_unlimited: true,
      },
      { daily_limit: 0, daily_used: 0, daily_remaining: 0, token_unlimited: true },
      false,
    );
    expect(state.unlimited).toBe(true);
    expect(state.displayPct).toBe(0);
    expect(state.statusKey).toBe("chat.settings.gaugeStatusUnlimited");
  });
});