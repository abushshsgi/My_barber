import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../ui/AppIcon";
import { appFontBold } from "../../theme/app-font";
import { colors } from "../../theme/colors";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";

type Props = {
  fg?: string;
  muted?: string;
  bg?: string;
  style?: StyleProp<ViewStyle>;
};

/** Backend PAYME_ENABLED=false bo'lganda to'lash tugmasi o'rniga chiqadi. */
export function PaymentsPausedNotice({
  fg = colors.fg,
  muted = colors.muted,
  bg = colors.promo,
  style,
}: Props) {
  const { t } = useTranslation();
  return (
    <View style={[styles.box, { backgroundColor: bg }, style]} accessibilityRole="text">
      <AppIcon name="pause" size="button" color={muted} strokeVariant="ui" style={styles.icon} />
      <View style={styles.copy}>
        <Text style={[styles.title, { color: fg }]}>{t("profile.paymentsPausedTitle")}</Text>
        <Text style={[styles.body, { color: muted }]}>{t("profile.paymentsPausedBody")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: scale(10),
    borderRadius: moderateScale(16),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(12),
  },
  icon: { marginTop: 1 },
  copy: { flex: 1, gap: 2 },
  title: { ...appFontBold, fontSize: fontSize(15) },
  body: { fontSize: fontSize(13), lineHeight: fontSize(18) },
});
