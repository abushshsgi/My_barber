import { StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { formatOtpCooldownMmSs } from "../../auth/otp-resend-cooldown";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, scale } from "../../utils/responsive";

type Props = {
  secondsLeft: number;
};

/** Telefon ostidagi Telegram uslubidagi qayta yuborish qatori — faqat vaqt qismi qalin. */
export function OtpResendHint({ secondsLeft }: Props) {
  const { t } = useTranslation();
  const cooling = secondsLeft > 0;
  const timeLabel = formatOtpCooldownMmSs(secondsLeft);

  if (!cooling) {
    const ready = t("auth.otpResendReady");
    return (
      <Text
        maxFontSizeMultiplier={1.3}
        style={styles.inline}
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        {ready}
      </Text>
    );
  }

  const prefix = t("auth.otpResendCountdownPrefix");
  const label = `${prefix}${timeLabel}`;

  return (
    <Text
      maxFontSizeMultiplier={1.3}
      style={styles.inline}
      accessibilityRole="text"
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
    color: C.muted,
  },
  time: {
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    color: C.muted,
  },
});