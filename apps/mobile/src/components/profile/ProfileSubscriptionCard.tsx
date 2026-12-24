import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { UsageRing } from "../morph/UsageMeter";
import { NavChevron } from "../ui/NavChevron";
import { PressableFeedback } from "../ui/PressableFeedback";
import { Skeleton } from "../ui/Skeleton";
import {
  pickProfileSubscriptionSecondary,
  profileSubscriptionRemainPct,
} from "../../lib/profile-subscription-display";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import {
  SETTINGS_GROUP_BORDER,
  SETTINGS_SCREEN_BG,
} from "../../theme/settings-premium";
import { COMPONENT_DIMENSIONS } from "../../theme/mobile-tokens";
import type { MorphPalette } from "../../theme/morph-appearance";
import {
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

const CARD_PAD = 12;
const RING_DP = 44;
const RING_STROKE = 3;
const CARD_RADIUS = 16;

export type ProfileSubscriptionCardProps = {
  ready: boolean;
  hasActive: boolean;
  aiLimit: number;
  aiRemain: number;
  plan: string;
  days: number | null | undefined;
  onPress: () => void;
};

export function ProfileSubscriptionCard({
  ready,
  hasActive,
  aiLimit,
  aiRemain,
  plan,
  days,
  onPress,
}: ProfileSubscriptionCardProps) {
  const { t } = useTranslation();
  const { colors: pal, fs } = useMorphAppearance();
  const screenBg = SETTINGS_SCREEN_BG[pal.theme];
  const groupBorder = SETTINGS_GROUP_BORDER[pal.theme];
  const cardBg = pal.theme === "dark" ? screenBg : "#FFFFFF";
  const divider = pal.theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const styles = makeStyles(pal, fs, cardBg, groupBorder, divider);

  const remainPct = profileSubscriptionRemainPct(aiRemain, aiLimit);
  const secondary = ready
    ? pickProfileSubscriptionSecondary(t, {
        hasActive,
        aiLimit,
        aiRemain,
        plan,
        days,
      })
    : "";

  return (
    <View style={styles.card}>
      <View style={styles.usageTop}>
        <View style={styles.usageCopy}>
          <Text style={styles.title} allowFontScaling maxFontSizeMultiplier={2}>
            {t("profile.subscription")}
          </Text>
          {ready ? (
            <Text
              style={styles.secondary}
              allowFontScaling
              maxFontSizeMultiplier={2}
              numberOfLines={3}
            >
              {secondary}
            </Text>
          ) : (
            <Skeleton
              width="72%"
              height={verticalScale(18)}
              radius={moderateScale(6)}
              style={styles.secondarySkeleton}
            />
          )}
        </View>
        <View style={styles.ringSlot}>
          <UsageRing
            pct={ready ? remainPct : 0}
            color={pal.fg}
            size={scale(RING_DP)}
            stroke={RING_STROKE}
          >
            {ready ? (
              <Text style={styles.ringPct} allowFontScaling maxFontSizeMultiplier={1.5}>
                {aiLimit > 0 ? `${remainPct}%` : "—"}
              </Text>
            ) : (
              <Skeleton
                width={scale(28)}
                height={verticalScale(14)}
                radius={moderateScale(4)}
              />
            )}
          </UsageRing>
        </View>
      </View>
      <View style={styles.divider} />
      <PressableFeedback
        onPress={onPress}
        disabled={!ready}
        style={styles.navRow}
        accessibilityRole="button"
        accessibilityLabel={t("profile.subscriptionAndFeatures")}
        accessibilityState={{ disabled: !ready }}
      >
        <Text style={styles.navLabel} allowFontScaling maxFontSizeMultiplier={2}>
          {t("profile.subscriptionAndFeatures")}
        </Text>
        <NavChevron morph color={pal.muted} />
      </PressableFeedback>
    </View>
  );
}

function makeStyles(
  pal: MorphPalette,
  fs: (n: number) => number,
  cardBg: string,
  groupBorder: string,
  dividerColor: string,
) {
  return StyleSheet.create({
    card: {
      backgroundColor: cardBg,
      borderRadius: moderateScale(CARD_RADIUS),
      borderWidth: 1,
      borderColor: groupBorder,
      paddingHorizontal: scale(CARD_PAD),
      paddingTop: verticalScale(CARD_PAD),
      paddingBottom: 0,
      marginBottom: verticalScale(12),
      shadowOpacity: 0,
      elevation: 0,
      overflow: "hidden",
    },
    usageTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: moderateScale(12),
      minHeight: scale(RING_DP),
      paddingBottom: verticalScale(CARD_PAD),
    },
    usageCopy: {
      flex: 1,
      minWidth: 0,
      justifyContent: "center",
      gap: verticalScale(4),
    },
    title: {
      fontSize: fs(16),
      lineHeight: fs(22),
      fontWeight: "600",
      fontFamily: "Inter_600SemiBold",
      color: pal.fg,
    },
    secondary: {
      fontSize: fs(13),
      lineHeight: fs(18),
      fontWeight: "400",
      fontFamily: "Inter_400Regular",
      color: pal.muted,
    },
    secondarySkeleton: {
      marginTop: verticalScale(2),
    },
    ringSlot: {
      width: scale(RING_DP),
      height: scale(RING_DP),
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    ringPct: {
      fontSize: fs(12),
      lineHeight: fs(16),
      fontWeight: "600",
      fontFamily: "Inter_600SemiBold",
      color: pal.fg,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: dividerColor,
      marginHorizontal: -scale(CARD_PAD),
    },
    navRow: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
      paddingVertical: verticalScale(4),
      gap: moderateScale(8),
    },
    navLabel: {
      flex: 1,
      fontSize: fs(15),
      lineHeight: fs(20),
      fontWeight: "500",
      fontFamily: "Inter_500Medium",
      color: pal.fg,
    },
  });
}