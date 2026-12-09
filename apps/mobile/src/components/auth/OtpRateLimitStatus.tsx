import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { formatOtpCooldownMmSs } from "../../auth/otp-resend-cooldown";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize } from "../../utils/responsive";

const SUCCESS_GREEN = "#16A34A";

type Props = {
  mode: "running" | "ready";
  secondsLeft: number;
};

export function OtpRateLimitStatus({ mode, secondsLeft }: Props) {
  const { t } = useTranslation();

  if (mode === "running") {
    return (
      <View style={styles.card} accessibilityRole="alert">
        <Text maxFontSizeMultiplier={1.3} style={styles.title}>
          {t("auth.otpRateLimitTitle")}
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
          {t("auth.otpRateLimitWait")}
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={styles.timer}
          accessibilityLabel={t("auth.otpRateLimitTimerA11y", {
            time: formatOtpCooldownMmSs(secondsLeft),
          })}
        >
          {formatOtpCooldownMmSs(secondsLeft)}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, styles.cardReady]} accessibilityRole="text">
      <View style={styles.readyRow}>
        <Ionicons name="checkmark-circle" size={22} color={SUCCESS_GREEN} />
        <Text maxFontSizeMultiplier={1.3} style={styles.titleReady}>
          {t("auth.otpRateLimitReadyTitle")}
        </Text>
      </View>
      <Text maxFontSizeMultiplier={1.3} style={styles.subtitleReady}>
        {t("auth.otpRateLimitReadySub")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    alignItems: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  cardReady: {
    backgroundColor: "#F0FDF4",
    borderColor: "#BBF7D0",
  },
  title: {
    textAlign: "center",
    fontSize: fontSize(16),
    lineHeight: fontSize(22),
    fontWeight: "700",
    color: C.fg,
  },
  subtitle: {
    textAlign: "center",
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    fontWeight: "400",
    color: C.muted,
  },
  timer: {
    marginTop: 4,
    fontSize: fontSize(28),
    lineHeight: fontSize(34),
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    color: C.fg,
    letterSpacing: 1,
  },
  readyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titleReady: {
    fontSize: fontSize(16),
    lineHeight: fontSize(22),
    fontWeight: "700",
    color: C.fg,
  },
  subtitleReady: {
    textAlign: "center",
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    fontWeight: "400",
    color: C.muted,
  },
});