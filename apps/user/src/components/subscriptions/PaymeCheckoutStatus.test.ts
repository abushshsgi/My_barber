import { describe, expect, it } from "vitest";
import { canOpenPaymeCheckout } from "./PaymeCheckoutStatus";

const URL = "https://checkout.paycom.uz/abc";

describe("canOpenPaymeCheckout", () => {
  it("hides the Payme link when Payme is paused even if a stale checkout_url is present", () => {
    expect(
      canOpenPaymeCheckout({ status: "pending", checkout_url: URL, payme_enabled: false }),
    ).toBe(false);
  });

  it("shows the link for a pending order while Payme is enabled", () => {
    expect(
      canOpenPaymeCheckout({ status: "pending", checkout_url: URL, payme_enabled: true }),
    ).toBe(true);
  });

  it("keeps the link for older backends that do not send payme_enabled", () => {
    expect(canOpenPaymeCheckout({ status: "pending", checkout_url: URL })).toBe(true);
  });

  it("hides the link without checkout_url or once the order is no longer pending", () => {
    expect(canOpenPaymeCheckout(null)).toBe(false);
    expect(
      canOpenPaymeCheckout({ status: "pending", checkout_url: null, payme_enabled: true }),
    ).toBe(false);
    expect(canOpenPaymeCheckout({ status: "paid", checkout_url: URL, payme_enabled: true })).toBe(
      false,
    );
  });
});
