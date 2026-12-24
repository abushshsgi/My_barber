import {
  pickProfileSubscriptionSecondary,
  profileSubscriptionRemainPct,
} from "../profile-subscription-display";

const t = (key: string, opts?: Record<string, unknown>) => {
  if (key === "profile.generationsRemaining") {
    return `${opts?.count} left`;
  }
  if (key === "profile.subDaysLeft") {
    return `${opts?.count} days`;
  }
  if (key === "profile.noSubscription") return "no sub";
  return key;
};

describe("profileSubscriptionRemainPct", () => {
  it("returns remaining share of limit", () => {
    expect(profileSubscriptionRemainPct(3, 10)).toBe(30);
    expect(profileSubscriptionRemainPct(10, 10)).toBe(100);
    expect(profileSubscriptionRemainPct(0, 10)).toBe(0);
  });

  it("returns 0 when limit is missing", () => {
    expect(profileSubscriptionRemainPct(5, 0)).toBe(0);
  });

  it("clamps over-limit remain values", () => {
    expect(profileSubscriptionRemainPct(15, 10)).toBe(100);
  });
});

describe("pickProfileSubscriptionSecondary", () => {
  it("prefers generations remaining when limit is set", () => {
    expect(
      pickProfileSubscriptionSecondary(t, {
        hasActive: true,
        aiLimit: 10,
        aiRemain: 4,
        plan: "Plus",
        days: 5,
      }),
    ).toBe("4 left");
  });

  it("shows days when active without generation limit", () => {
    expect(
      pickProfileSubscriptionSecondary(t, {
        hasActive: true,
        aiLimit: 0,
        aiRemain: 0,
        plan: "Plus",
        days: 12,
      }),
    ).toBe("12 days");
  });

  it("shows no subscription when inactive", () => {
    expect(
      pickProfileSubscriptionSecondary(t, {
        hasActive: false,
        aiLimit: 0,
        aiRemain: 0,
        plan: "Free",
        days: null,
      }),
    ).toBe("no sub");
  });
});