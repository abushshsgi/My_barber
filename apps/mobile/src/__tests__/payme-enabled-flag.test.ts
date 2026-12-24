import { describe, expect, it, vi } from "vitest";
import type { SubscriptionMe } from "../api/subscriptions";

vi.mock("../i18n/config", () => ({ default: { language: "uz" } }));
vi.mock("../lib/payme-checkout", () => ({ createPaymeReceipt: vi.fn() }));
vi.mock("../lib/payme-session", () => ({
  clearPaymeOrder: vi.fn(),
  notifyPaymeActivated: vi.fn(),
  onPaymeActivated: vi.fn(() => () => undefined),
  rememberPaymeOrder: vi.fn(),
  stopPaymeWatch: vi.fn(),
  watchPaymeOrder: vi.fn(),
}));
vi.mock("../api/subscriptions", () => ({
  cancelSubscription: vi.fn(),
  fetchSubscriptionMe: vi.fn(),
  fetchSubscriptionPaymentStatus: vi.fn(),
  fetchSubscriptionPlans: vi.fn(),
}));

const api = await import("../api/subscriptions");
const { clearSubscriptionSnapshot, loadSnapshot, resolvePaymeEnabled } = await import(
  "../hooks/useSubscriptions"
);

function meWith(payme_enabled: boolean): SubscriptionMe {
  return { payments: { payme_enabled } } as SubscriptionMe;
}

describe("loadSnapshot Payme flag", () => {
  it("does not re-enable Payme from a stale cached /me after Payme is switched off", async () => {
    clearSubscriptionSnapshot();
    vi.mocked(api.fetchSubscriptionPlans).mockResolvedValueOnce({
      plans: [],
      payments: { payme_enabled: true },
    } as never);
    vi.mocked(api.fetchSubscriptionMe).mockResolvedValueOnce(meWith(true));
    expect((await loadSnapshot(true)).paymeEnabled).toBe(true);

    vi.mocked(api.fetchSubscriptionPlans).mockResolvedValueOnce({
      plans: [],
      payments: { payme_enabled: false },
    } as never);
    vi.mocked(api.fetchSubscriptionMe).mockRejectedValueOnce(new Error("Network request failed"));
    const snap = await loadSnapshot(true);

    expect(snap.paymeEnabled).toBe(false);
    expect(snap.me).toEqual(meWith(true));
  });
});

describe("resolvePaymeEnabled", () => {
  it("stays off when the catalog says Payme is off and /me failed", () => {
    expect(resolvePaymeEnabled({ payme_enabled: false }, null)).toBe(false);
  });

  it("stays off when catalog has no payments block and /me failed", () => {
    expect(resolvePaymeEnabled(undefined, null)).toBe(false);
  });

  it("is on when the fresh catalog enables Payme", () => {
    expect(resolvePaymeEnabled({ payme_enabled: true }, null)).toBe(true);
  });

  it("is on when a fresh /me enables Payme", () => {
    expect(resolvePaymeEnabled(undefined, meWith(true))).toBe(true);
  });

  it("is off when both fresh sources say off", () => {
    expect(resolvePaymeEnabled({ payme_enabled: false }, meWith(false))).toBe(false);
  });
});
