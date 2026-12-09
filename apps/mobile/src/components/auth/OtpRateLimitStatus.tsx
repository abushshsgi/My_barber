import { StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { formatOtpCooldownMmSs } from "../../auth/otp-resend-cooldown";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, scale } from "../../utils/responsive";

type Props = {
  secondsLeft: number;
};

/** Telegram uslubidagi qisqa kutish qatori — faqat taymer ishlayotganda. */
export function OtpRateLimitStatus({ secondsLeft }: Props) {
  const { t } = useTranslation();
  const timeLabel = formatOtpCooldownMmSs(secondsLeft);
  const prefix = t("auth.otpResendCountdownPrefix");
  const label = `${prefix}${timeLabel}`;

  return (
    <Text
      maxFontSizeMultiplier={1.3}
      style={styles.inline}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={label}
    >
      {prefix}
      <Text style={styles.time}>{timeLabel}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  inline: {
    alignSelf: "stretch",
    textAlign: "left",
    paddingLeft: scale(6),
    fontSize: fontSize(12),
    lineHeight: fontSize(16),
    fontWeight: "400",
    fontVariant: ["tabular-nums"],
    color: C.muted,
  },
  time: {
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    color: C.muted,
  },
});