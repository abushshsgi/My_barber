import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { MorphChatLimits } from "../../api/ai";
import type { SubscriptionMe, SubscriptionPlan } from "../../api/subscriptions";
import { AppIcon } from "../ui/AppIcon";
import { AppText } from "../ui/AppText";
import { AppSwitch } from "../ui/AppSwitch";
import { resolveAiChatGaugeState } from "../../lib/ai-usage-chat-gauge";
import {
  buildAiUsageFeatureRows,
  subscriptionPlanDisplayName,
  subscriptionPlanLabelKey,
} from "../../lib/ai-usage-limits";
import { resolveUpgradeFloatingCard } from "../../lib/subscription-upgrade-recommendation";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { SETTINGS_SCREEN_BG } from "../../theme/settings-premium";
import { SPACING } from "../../theme/mobile-tokens";
import { scale, verticalScale } from "../../utils/responsive";
import { AiUsageArcGauge } from "./ai-usage-limits/AiUsageArcGauge";
import { AiUsageFeatureRow } from "./ai-usage-limits/AiUsageFeatureRow";
import { AiUsageLimitsSkeleton } from "./ai-usage-limits/AiUsageLimitsSkeleton";
import { SubscriptionUpgradeFloatingCard } from "./ai-usage-limits/SubscriptionUpgradeFloatingCard";

const SEPARATOR = { light: "#E8E8E8", dark: "#303030" } as const;

type Props = {
  me: SubscriptionMe | null;
  plans: SubscriptionPlan[];
  chatLimits: MorphChatLimits | null;
  meLoading: boolean;
  limitsLoading: boolean;
  plansLoading?: boolean;
  meError: string | null;
  plansError?: string | null;
  limitNotify: boolean | null;
  onLimitNotifyChange: (v: boolean) => void;
  limitNotifyBusy?: boolean;
  onUpgrade?: (planCode?: string) => void;
  onRetry?: () => void;
};

export function AiUsageLimitsPanel({
  me,
  plans,
  chatLimits,
  meLoading,
  limitsLoading,
  plansLoading,
  meError,
  plansError,
  limitNotify,
  onLimitNotifyChange,
  limitNotifyBusy,
  onUpgrade,
  onRetry,
}: Props) {
  const { t, i18n } = useTranslation();
  const { colors: pal } = useMorphAppearance();
  const screenBg = SETTINGS_SCREEN_BG[pal.theme];
  const separator = SEPARATOR[pal.theme];

  const rows = useMemo(() => buildAiUsageFeatureRows(me, chatLimits), [me, chatLimits]);
  const gauge = useMemo(
    () =>
      resolveAiChatGaugeState(
        me?.usage ?? null,
        chatLimits,
        (meLoading && !me) || (limitsLoading && !chatLimits),
      ),
    [me, chatLimits, meLoading, limitsLoading],
  );

  const floating = useMemo(
    () =>
      resolveUpgradeFloatingCard(
        me,
        plans,
        i18n.resolvedLanguage || i18n.language,
        (key, options) => t(key, options),
        Boolean(meLoading || plansLoading),
        Boolean((meError || plansError) && !me),
      ),
    [me, plans, i18n.language, i18n.resolvedLanguage, t, meLoading, plansLoading, meError, plansError],
  );

  const planPillLabel = useMemo(() => {
    const localized = subscriptionPlanDisplayName(
      me,
      plans,
      i18n.resolvedLanguage || i18n.language,
    );
    if (localized) return localized;
    if (meLoading && !me) return "…";
    return t(subscriptionPlanLabelKey(me));
  }, [me, plans, i18n.language, i18n.resolvedLanguage, meLoading, t]);

  const fmtCount = useMemo(() => {
    const locale =
      (i18n.resolvedLanguage || i18n.language || "uz").slice(0, 2) === "en"
        ? "en-US"
        : (i18n.resolvedLanguage || i18n.language || "uz").slice(0, 2) === "ru"
          ? "ru-RU"
          : "uz-UZ";
    return (n: number) => Math.round(n).toLocaleString(locale);
  }, [i18n.language, i18n.resolvedLanguage]);

  const showSkeleton =
    ((meLoading && !me) || (limitsLoading && !chatLimits)) && rows.length === 0;

  const showStaleBanner = Boolean(me && meError);

  return (
    <View style={[styles.root, { backgroundColor: screenBg }]}>
      {showSkeleton ? (
        <AiUsageLimitsSkeleton trackColor={pal.track} screenBg={screenBg} />
      ) : (
        <>
          <AiUsageArcGauge
            gauge={gauge}
            planPillLabel={planPillLabel}
            palette={{ theme: pal.theme, track: pal.track, fg: pal.fg, muted: pal.muted }}
          />

          {rows.length > 0 ? (
            <View style={styles.rowList}>
              {rows.map((row, index) => (
                <AiUsageFeatureRow
                  key={row.id}
                  row={row}
                  fmtCount={fmtCount}
                  dividerColor={separator}
                  iconColor={pal.fg}
                  isLast={index === rows.length - 1}
                />
              ))}
            </View>
          ) : (
            <AppText variant="body" colorRole="secondary">
              {t("chat.settings.limitsEmpty")}
            </AppText>
          )}

          <View style={[styles.notifyRow, { borderTopColor: separator }]}>
            <AppIcon name="notifications" size="settings" color={pal.fg} strokeVariant="ui" />
            <View style={styles.notifyCopy}>
              <AppText variant="button" colorRole="primary">
                {t("chat.settings.limitNotify")}
              </AppText>
              <AppText variant="metadata" colorRole="secondary">
                {t("chat.settings.limitNotifyBefore")}
              </AppText>
            </View>
            {limitNotify == null ? (
              <View style={styles.switchPlaceholder} />
            ) : (
              <AppSwitch
                morph
                value={limitNotify}
                disabled={limitNotifyBusy}
                onValueChange={onLimitNotifyChange}
                accessibilityLabel={t("chat.settings.limitNotify")}
              />
            )}
          </View>

          {onUpgrade ? (
            <SubscriptionUpgradeFloatingCard
              state={floating}
              theme={pal.theme}
              lang={i18n.resolvedLanguage || i18n.language}
              onPress={() => {
                if (floating.mode === "upgrade") {
                  onUpgrade(floating.plan.code);
                } else {
                  onUpgrade();
                }
              }}
            />
          ) : null}
        </>
      )}

      {showStaleBanner ? (
        <View style={styles.errorBox}>
          <AppText variant="metadata" colorRole="secondary">
            {meError}
          </AppText>
          {onRetry ? (
            <Pressable onPress={onRetry} accessibilityRole="button">
              <AppText variant="button" colorRole="primary">
                {t("common.retry")}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {!showSkeleton && meError && !me ? (
        <View style={styles.errorBox}>
          <AppText variant="body" colorRole="secondary">
            {meError}
          </AppText>
          {onRetry ? (
            <Pressable onPress={onRetry} accessibilityRole="button">
              <AppText variant="button" colorRole="primary">
                {t("common.retry")}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: verticalScale(14),
    paddingTop: verticalScale(SPACING.compact),
  },
  rowList: {
    gap: 0,
    marginTop: verticalScale(-2),
  },
  notifyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: scale(12),
    paddingTop: verticalScale(12),
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: verticalScale(56),
  },
  notifyCopy: {
    flex: 1,
    gap: verticalScale(2),
  },
  switchPlaceholder: {
    width: 51,
    height: 31,
    borderRadius: 16,
    opacity: 0.2,
  },
  errorBox: {
    gap: verticalScale(8),
    alignItems: "flex-start",
  },
});