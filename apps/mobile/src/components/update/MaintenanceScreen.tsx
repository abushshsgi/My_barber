import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "../ui/AppIcon";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import { typographyStyle } from "../../theme/typography";
import { scale, verticalScale } from "../../utils/responsive";

export function MaintenanceScreen() {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const styles = useMemo(() => createStyles(pal), [pal]);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top + verticalScale(40) }]}>
      <AppIcon name="maintenance" size="emptyState" strokeVariant="emptyState" color={pal.fg} />
      <Text style={styles.title}>{t("about.maintenanceTitle")}</Text>
      <Text style={styles.body}>{t("about.maintenanceBody")}</Text>
    </View>
  );
}

function createStyles(pal: ShellTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: pal.bg,
      alignItems: "center",
      paddingHorizontal: scale(32),
      gap: verticalScale(12),
    },
    title: { ...typographyStyle("heading"), color: pal.fg, textAlign: "center" },
    body: { ...typographyStyle("body"), color: pal.muted, textAlign: "center" },
  });
}