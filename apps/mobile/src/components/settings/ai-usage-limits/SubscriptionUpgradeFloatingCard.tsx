import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../../ui/AppIcon";
import { AppText } from "../../ui/AppText";
import { PressableFeedback } from "../../ui/PressableFeedback";
import { pickPlanName } from "../../../lib/plan-labels";
import type { UpgradeFloatingCardState } from "../../../lib/subscription-upgrade-recommendation";
import { moderateScale, scale, verticalScale } from "../../../utils/responsive";

type Props = {
  state: UpgradeFloatingCardState;
  theme: "light" | "dark";
  lang: string | undefined;
  onPress: () => void;
};

export function SubscriptionUpgradeFloatingCard({ state, theme, lang, onPress }: Props) {
  const { t } = useTranslation();
  const cardBg = theme === "dark" ? "#202020" : "#F5F5F5";
  const actionBg = theme === "dark" ? "#FFFFFF" : "#111111";
  const actionIcon = theme === "dark" ? "#111111" : "#FFFFFF";

  if (state.mode === "loading") {
    return (
      <View style={[styles.card, styles.cardSkeleton, { backgroundColor: cardBg }]}>
        <ActivityIndicator color={actionBg} />
      </View>
    );
  }

  if (state.mode === "error" || state.mode === "empty") {
    return null;
  }

  const isManage = state.mode === "manage";
  const title =
    isManage ? state.planName : pickPlanName(state.plan, lang);
  const subtitle = isManage
    ? t("chat.settings.manageSubscription")
    : state.priceLine;
  const icon = isManage ? "forward" : "arrowUpRight";

  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={state.accessibilityLabel}
      pressedScale={0.98}
      pressedOpacity={0.92}
      style={[styles.card, { backgroundColor: cardBg }]}
    >
      <View style={styles.copy}>
        <AppText variant="caption" colorRole="secondary">
          {isManage ? t("chat.settings.currentPlanLabel") : t("chat.settings.upgradePlan")}
        </AppText>
        <AppText variant="sectionTitle" colorRole="primary" numberOfLines={3}>
          {title}
        </AppText>
        <AppText variant="metadata" colorRole="secondary" numberOfLines={2}>
          {subtitle}
        </AppText>
      </View>
      <View style={[styles.action, { backgroundColor: actionBg }]}>
        <AppIcon name={icon} size="button" color={actionIcon} strokeVariant="ui" />
      </View>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: moderateScale(20),
    padding: scale(16),
    minHeight: verticalScale(88),
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(12),
  },
  cardSkeleton: {
    justifyContent: "center",
    alignItems: "center",
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: verticalScale(3),
    justifyContent: "center",
  },
  action: {
    width: scale(48),
    height: scale(48),
    borderRadius: scale(24),
    alignItems: "center",
    justifyContent: "center",
  },
});