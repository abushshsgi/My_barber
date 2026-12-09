import { StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, scale } from "../../utils/responsive";

type Props = {
  code: string;
};

/** Faqat test raqam — serverdan kelgan `debug_code` (toast o‘rniga doimiy qator). */
export function OtpDevCodeHint({ code }: Props) {
  const { t } = useTranslation();
  const label = t("auth.devOtpHint", { code });

  return (
    <Text
      maxFontSizeMultiplier={1.3}
      style={styles.hint}
      accessibilityRole="text"
      accessibilityLabel={label}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  hint: {
    alignSelf: "stretch",
    textAlign: "left",
    paddingLeft: scale(6),
    fontSize: fontSize(12),
    lineHeight: fontSize(16),
    fontWeight: "400",
    fontVariant: ["tabular-nums"],
    color: C.muted,
  },
});