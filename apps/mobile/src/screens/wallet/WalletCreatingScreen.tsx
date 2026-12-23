import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../../components/ui/DynamicAppIcon";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { safeBottom, safeTop } from "../../lib/safe-area";
import { morfWordmark, morfWordmarkWhite } from "../../branding/morf-logo";
import { useAppShell } from "../../lib/AppShellContext";
import { useShellTheme } from "../../lib/useShellTheme";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = {
  /** welcome — Get Started; creating — API; ready — tayyor; error — xato */
  phase?: "welcome" | "creating" | "ready" | "error";
  error?: string | null;
  cardholderName?: string;
  onGetStarted?: () => void;
};

const BG = "#FAFAFA";
const INK = "#111111";
const GREEN = "#111111";
const CARD = "#E8E8E8";
const CARD_BACK = "#2A2A2A";

/** Birinchi kirish — yashil kartali onboarding + hamyon yaratish. */
export function WalletCreatingScreen({
  phase = "welcome",
  error,
  cardholderName,
  onGetStarted,
}: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const insets = useSafeAreaInsets();
  const { shell } = useAppShell();
  const isMorph = shell === "morph";
  const brand = isMorph ? "Morf AI" : "Mysaloon";
  const holder = (cardholderName || t("common.user")).trim();
  const tilt = useSharedValue(-8);
  const floatY = useSharedValue(0);

  useEffect(() => {
    tilt.value = withTiming(-10, { duration: 700, easing: Easing.out(Easing.cubic) });
    floatY.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [tilt, floatY]);

  const cardAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }, { rotate: `${tilt.value}deg` }],
  }));

  const busy = phase === "creating" || phase === "ready";
  const ctaLabel =
    phase === "error"
      ? t("walletPages.retry")
      : phase === "creating"
        ? t("walletPages.creating")
        : phase === "ready"
          ? t("walletPages.readyCta")
          : t("walletPages.getStarted");

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: pal.bg,
          paddingTop: safeTop(insets.top, 20),
          paddingBottom: safeBottom(insets.bottom, 12),
        },
      ]}
    >
      <View style={styles.logoRow}>
        {isMorph ? (
          <Image
            source={pal.status === "light" ? morfWordmarkWhite : morfWordmark}
            style={styles.morphLogo}
            contentFit="contain"
            accessibilityLabel="Morf AI"
          />
        ) : (
          <>
            <View style={[styles.logoBlock, { backgroundColor: pal.fg }]} />
            <View style={[styles.logoBlock, styles.logoBlockOffset, { backgroundColor: pal.fg }]} />
            <Text style={[styles.logoText, { color: pal.fg }]}>{brand}</Text>
          </>
        )}
      </View>

      <View style={styles.stage}>
        <View style={styles.cardBack} />
        <Animated.View style={[styles.cardFrontWrap, cardAnim]}>
          <LinearGradient
            colors={[CARD, "#D4D4D4"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardFront}
          >
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.balLabel}>{t("walletPages.creatingBalance")}</Text>
                <Text style={styles.balValue}>{t("walletPages.creatingZero")}</Text>
              </View>
              <View style={styles.chip} />
            </View>
            <Text style={styles.cardNumber}>•••• •••• •••• ••••</Text>
            <View style={styles.cardBottom}>
              <View style={{ flex: 1 }}>
                <Text style={styles.holderLabel}>{t("walletPages.cardHolder")}</Text>
                <Text style={styles.holderName} numberOfLines={1}>
                  {holder}
                </Text>
              </View>
              <View style={styles.mc}>
                <View style={[styles.mcDot, { backgroundColor: "#EB001B" }]} />
                <View style={[styles.mcDot, styles.mcDotR, { backgroundColor: "#F79E1B" }]} />
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>

      <View style={styles.copy}>
        <Text style={[styles.title, { color: pal.fg }]}>
          {phase === "error"
            ? t("walletPages.failTitle")
            : phase === "creating"
              ? t("walletPages.creatingTitle")
              : phase === "ready"
                ? t("walletPages.readyTitle")
                : t("walletPages.welcomeTitle")}
        </Text>
        <Text style={[styles.sub, { color: pal.muted }]}>
          {error
            ? error
            : phase === "creating"
              ? t("walletPages.issuing")
              : phase === "ready"
                ? t("walletPages.readySub")
                : t("walletPages.welcomeSub")}
        </Text>
      </View>

      <Pressable
        style={[styles.cta, { backgroundColor: pal.fg }, busy && styles.ctaBusy]}
        disabled={busy}
        onPress={onGetStarted}
        accessibilityRole="button"
        accessibilityLabel={ctaLabel}
      >
        {phase === "creating" ? (
          <ActivityIndicator color={pal.onAccent} />
        ) : phase === "ready" ? (
          <AppIcon name="check" size="settings" color={pal.onAccent} strokeVariant="ui" />
        ) : (
          <Text style={[styles.ctaText, { color: pal.onAccent }]}>{ctaLabel}</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
    paddingHorizontal: scale(24),
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
    marginBottom: verticalScale(8),
  },
  logoBlock: {
    width: scale(10),
    height: scale(10),
    borderRadius: moderateScale(2),
    backgroundColor: GREEN,
  },
  logoBlockOffset: {
    marginTop: verticalScale(8),
    marginLeft: -scale(4),
  },
  logoText: {
    marginLeft: scale(8),
    fontSize: fontSize(15),
    fontWeight: "700",
    color: INK,
    letterSpacing: -0.2,
  },
  morphLogo: {
    width: scale(120),
    height: verticalScale(28),
  },
  stage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: verticalScale(220),
  },
  cardBack: {
    position: "absolute",
    width: "86%",
    maxWidth: scale(320),
    aspectRatio: 1.586,
    borderRadius: moderateScale(22),
    backgroundColor: CARD_BACK,
    transform: [{ rotate: "8deg" }, { translateY: 10 }],
  },
  cardFrontWrap: {
    width: "88%",
    maxWidth: scale(330),
  },
  cardFront: {
    aspectRatio: 1.586,
    borderRadius: moderateScale(22),
    padding: moderateScale(22),
    justifyContent: "space-between",
    shadowColor: "#111111",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: verticalScale(10) },
    elevation: 8,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  balLabel: {
    fontSize: fontSize(11),
    fontWeight: "600",
    color: "rgba(17,17,17,0.55)",
  },
  balValue: {
    marginTop: verticalScale(4),
    fontSize: fontSize(26),
    color: INK,
    letterSpacing: -0.6,
  },
  chip: {
    width: scale(36),
    height: verticalScale(26),
    borderRadius: moderateScale(5),
    backgroundColor: "#C4C4C4",
    borderWidth: 1,
    borderColor: "rgba(17,17,17,0.2)",
  },
  cardNumber: {
    fontSize: fontSize(16),
    fontWeight: "600",
    color: INK,
    letterSpacing: 1.6,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: moderateScale(12),
  },
  holderLabel: {
    fontSize: fontSize(10),
    fontWeight: "600",
    color: "rgba(17,17,17,0.55)",
    letterSpacing: 0.4,
  },
  holderName: {
    marginTop: verticalScale(2),
    fontSize: fontSize(14),
    fontWeight: "700",
    color: INK,
  },
  mc: {
    width: scale(36),
    height: verticalScale(24),
    justifyContent: "center",
  },
  mcDot: {
    position: "absolute",
    width: scale(20),
    height: scale(20),
    borderRadius: moderateScale(10),
    left: 0,
    opacity: 0.92,
  },
  mcDotR: {
    left: scale(12),
  },
  copy: {
    marginBottom: verticalScale(20),
    gap: moderateScale(10),
  },
  title: {
    fontSize: fontSize(28),
    color: INK,
    letterSpacing: -0.6,
    lineHeight: fontSize(34),
  },
  sub: {
    fontSize: fontSize(14),
    lineHeight: fontSize(21),
    color: "rgba(17,17,17,0.62)",
    maxWidth: scale(340),
  },
  cta: {
    height: verticalScale(56),
    borderRadius: moderateScale(28),
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaBusy: {
    opacity: 0.85,
  },
  ctaText: {
    color: "#FFF",
    fontSize: fontSize(16),
    fontWeight: "700",
  },
});
