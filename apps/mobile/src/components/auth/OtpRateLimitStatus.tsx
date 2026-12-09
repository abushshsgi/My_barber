import { StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { formatOtpCooldownMmSs } from "../../auth/otp-resend-cooldown";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize } from "../../utils/responsive";

type Props = {
  mode: "running" | "ready";
  secondsLeft: number;
};

export function OtpRateLimitStatus({ mode, secondsLeft }: Props) {
  const { t } = useTranslation();

  const label =
    mode === "running"
      ? t("auth.otpRetryCountdown", { time: formatOtpCooldownMmSs(secondsLeft) })
      : t("auth.otpRateLimitReadyTitle");

  return (
    <Text
      maxFontSizeMultiplier={1.3}
      style={styles.inline}
      accessibilityRole={mode === "running" ? "alert" : "text"}
      accessibilityLabel={label}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  inline: {
    alignSelf: "stretch",
    textAlign: "left",
    fontSize: fontSize(13),
    lineHeight: fontSize(18),
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    color: C.fg,
  },
});