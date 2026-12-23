import { AppIcon } from "../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../components/ui/DynamicAppIcon";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { safeBottom, safeTop } from "../lib/safe-area";
import type { RootStackParamList } from "../navigation/RootNavigator";
import { colors } from "../theme/colors";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../utils/responsive";

type Props = NativeStackScreenProps<RootStackParamList, "BookingSuccess">;

export function BookingSuccessScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const { salonName, whenLabel } = route.params;
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: safeTop(insets.top, 40), paddingBottom: safeBottom(insets.bottom, 24) }]}>
      <View style={styles.iconWrap}>
        <AppIcon name="verified" size="emptyState" color={colors.fg} strokeVariant="emptyState" />
      </View>
      <Text style={styles.title}>{t("booking.successTitle")}</Text>
      <Text style={styles.sub}>
        {salonName}
        {"\n"}
        {whenLabel}
      </Text>

      <Pressable
        style={styles.primary}
        onPress={() =>
          navigation.reset({
            index: 0,
            routes: [{ name: "MainTabs", params: { screen: "Profile" } }],
          })
        }
      >
        <Text style={styles.primaryText}>{t("booking.goOrders")}</Text>
      </Pressable>
      <Pressable style={styles.secondary} onPress={() => navigation.popToTop()}>
        <Text style={styles.secondaryText}>{t("booking.goHome")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: scale(24),
    alignItems: "center",
  },
  iconWrap: {
    width: scale(96),
    height: scale(96),
    borderRadius: moderateScale(48),
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: verticalScale(20),
  },
  title: {
    fontSize: fontSize(26),
    color: colors.fg,
    letterSpacing: -0.4,
  },
  sub: {
    marginTop: verticalScale(10),
    textAlign: "center",
    fontSize: fontSize(14),
    lineHeight: fontSize(22),
    color: colors.muted,
    fontWeight: "600",
  },
  primary: {
    marginTop: verticalScale(36),
    alignSelf: "stretch",
    backgroundColor: colors.fg,
    borderRadius: moderateScale(16),
    minHeight: verticalScale(52),
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: "#FFF", fontSize: fontSize(15) },
  secondary: {
    marginTop: verticalScale(12),
    alignSelf: "stretch",
    borderRadius: moderateScale(16),
    minHeight: verticalScale(48),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  secondaryText: { color: colors.fg, fontWeight: "700", fontSize: fontSize(14) },
});
