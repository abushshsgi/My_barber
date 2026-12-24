import type { ReactNode } from "react";
import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import type { AppIconName } from "../../lib/app-icons";
import { useAboutTheme, type AboutTheme } from "../../lib/about-theme";
import { interFontFamilyForWeight } from "../../theme/app-font";
import { typographyStyle } from "../../theme/typography";
import { AppIcon } from "../ui/AppIcon";
import { moderateScale, scale, verticalScale } from "../../utils/responsive";

export function AboutSectionLabel({ children }: { children: string }) {
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

export function AboutRow({
  title,
  icon,
  onPress,
  last,
}: {
  title: string;
  icon: AppIconName;
  onPress: () => void;
  last?: boolean;
}) {
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        !last && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <AppIcon name={icon} size="settingsRow" color={theme.fg} />
      <Text style={styles.rowTitle}>{title}</Text>
      <AppIcon name="chevron" size="chevron" strokeVariant="chevron" color={theme.iconMuted} />
    </Pressable>
  );
}

export function AboutPrimaryButton({
  label,
  onPress,
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const busy = loading || disabled;
  return (
    <Pressable
      onPress={busy ? undefined : onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.primaryBtn,
        style,
        busy && styles.primaryBtnDisabled,
        pressed && !busy && styles.primaryBtnPressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={theme.buttonFg} />
      ) : (
        <Text style={styles.primaryBtnText}>{label}</Text>
      )}
    </Pressable>
  );
}

export function AboutInfoRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={[styles.infoRow, !last && styles.rowBorder]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} selectable>
        {value}
      </Text>
    </View>
  );
}

export function AboutBlock({ children }: { children: ReactNode }) {
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return <View style={styles.block}>{children}</View>;
}

export function AboutScreenScaffold({
  children,
}: {
  children: ReactNode;
  /** @deprecated — past padding ScrollView contentContainerStyle da beriladi. */
  bottomInset?: number;
}) {
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return <View style={styles.screen}>{children}</View>;
}

function createStyles(theme: AboutTheme) {
  const sectionLabel = typographyStyle("sectionLabel");
  const body = typographyStyle("body");
  const bodyMedium = typographyStyle("bodyMedium");
  const button = typographyStyle("button");
  const caption = typographyStyle("caption");

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    sectionLabel: {
      ...sectionLabel,
      marginTop: verticalScale(26),
      marginBottom: verticalScale(8),
      marginHorizontal: scale(22),
      letterSpacing: 0.4,
      textTransform: "uppercase",
      color: theme.muted,
    },
    block: {
      marginHorizontal: scale(20),
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: scale(14),
      minHeight: verticalScale(54),
      paddingHorizontal: scale(4),
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.divider,
    },
    rowPressed: {
      opacity: 0.72,
    },
    rowTitle: {
      ...body,
      flex: 1,
      color: theme.fg,
    },
    primaryBtn: {
      marginHorizontal: scale(20),
      marginTop: verticalScale(20),
      minHeight: verticalScale(51),
      borderRadius: scale(12),
      backgroundColor: theme.buttonBg,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: scale(20),
    },
    primaryBtnPressed: { opacity: 0.9 },
    primaryBtnDisabled: { opacity: 0.65 },
    primaryBtnText: {
      ...button,
      fontFamily: interFontFamilyForWeight(600),
      color: theme.buttonFg,
    },
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: scale(12),
      paddingVertical: verticalScale(14),
      paddingHorizontal: scale(4),
    },
    infoLabel: {
      ...body,
      color: theme.muted,
    },
    infoValue: {
      ...bodyMedium,
      flex: 1,
      textAlign: "right",
      color: theme.fg,
    },
  });
}