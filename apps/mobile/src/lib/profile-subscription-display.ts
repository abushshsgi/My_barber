/** Qolgan generatsiyalar foizi — halqa markazidagi % bilan mos (qolgan / limit). */
export function profileSubscriptionRemainPct(aiRemain: number, aiLimit: number): number {
  if (aiLimit <= 0) return 0;
  const remain = Math.max(0, aiRemain);
  return Math.min(100, Math.round((remain / aiLimit) * 100));
}

export type ProfileSubscriptionSecondaryInput = {
  hasActive: boolean;
  aiLimit: number;
  aiRemain: number;
  plan: string;
  days: number | null | undefined;
};

export function pickProfileSubscriptionSecondary(
  t: (key: string, opts?: Record<string, unknown>) => string,
  input: ProfileSubscriptionSecondaryInput,
): string {
  const { hasActive, aiLimit, aiRemain, plan, days } = input;
  if (aiLimit > 0) {
    return t("profile.generationsRemaining", { count: Math.max(0, aiRemain) });
  }
  if (hasActive) {
    if (days != null) {
      return t("profile.subDaysLeft", { count: days });
    }
    return plan;
  }
  return t("profile.noSubscription");
}