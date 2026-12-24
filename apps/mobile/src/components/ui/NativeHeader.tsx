import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useShellTheme } from "../../lib/useShellTheme";
import { colors } from "../../theme/colors";
import { typographyStyle } from "../../theme/typography";
import { AppStatusBar, safeTop } from "./AppStatusBar";
import { NativeBackButton, NativeBackSpacer } from "./NativeBackButton";
import { AppText } from "./AppText";
import { SettingsNavigationHeader } from "./SettingsNavigationHeader";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
  border?: boolean;
  largeTitle?: boolean;
  /** `settings` — Minimal Premium header (36dp orqaga, border yo‘q). */
  chrome?: "settings" | "classic";
  backAccessibilityLabel?: string;
};

/** Native stack header — back + title + optional right. */
export function NativeHeader({
  title,
  onBack,
  right,
  border = true,
  largeTitle = false,
  chrome = "settings",
  backAccessibilityLabel,
}: Props) {
  const insets = useSafeAreaInsets();
  const pal = useShellTheme();
  const topPad = safeTop(insets.top);

  if (!largeTitle && chrome === "settings") {
    return (
      <SettingsNavigationHeader
        title={title}
        onBack={onBack}
        right={right}
        backAccessibilityLabel={backAccessibilityLabel}
      />
    );
  }

  if (largeTitle) {
    return (
      <View style={[styles.largeWrap, { paddingTop: topPad, backgroundColor: pal.bg }]}>
        <AppStatusBar style={pal.status} />
        <View style={styles.largeTop}>
          {onBack ? <NativeBackButton minimal={false} onPress={onBack} /> : <NativeBackSpacer />}
          {right ?? <NativeBackSpacer />}
        </View>
        <AppText variant="pageTitle" colorRole="primary" style={styles.largeTitleText}>
          {title}
        </AppText>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: topPad, backgroundColor: pal.bg },
        border && [styles.border, { borderBottomColor: pal.border }],
      ]}
    >
      <AppStatusBar style={pal.status} />
      <View style={styles.row}>
        {onBack ? (
          <NativeBackButton onPress={onBack} accessibilityLabel={backAccessibilityLabel} />
        ) : (
          <NativeBackSpacer />
        )}
        <AppText
          variant="navigationTitle"
          colorRole="primary"
          style={styles.title}
          numberOfLines={1}
        >
          {title}
        </AppText>
        <View style={styles.right}>{right ?? <NativeBackSpacer />}</View>
      </View>
    </View>
  );
}

export function HeaderPill({
  label,
  icon,
  dark,
  onPress,
}: {
  label: string;
  icon?: ReactNode;
  dark?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.pill, dark ? styles.pillDark : styles.pillLight]}
    >
      {icon}
      <AppText
        variant="caption"
        style={[styles.pillText, dark && styles.pillTextDark]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.bg,
    width: "100%",
    maxWidth: "100%",
    paddingHorizontal: scale(16),
    paddingBottom: verticalScale(10),
  },
  border: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(10),
    minHeight: verticalScale(48),
  },
  title: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    textAlign: "center",
    letterSpacing: -0.2,
  },
  right: {
    minWidth: scale(40),
    alignItems: "flex-end",
  },
  largeWrap: {
    backgroundColor: colors.bg,
    paddingHorizontal: scale(16),
    paddingBottom: verticalScale(8),
  },
  largeTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: verticalScale(8),
  },
  largeTitleText: {
    letterSpacing: -0.5,
    marginBottom: verticalScale(4),
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
    borderRadius: 999,
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(8),
  },
  pillLight: {
    backgroundColor: colors.surface,
  },
  pillDark: {
    backgroundColor: colors.fg,
  },
  pillText: {
    ...typographyStyle("caption", fontSize),
    color: colors.fg,
  },
  pillTextDark: {
    color: "#FFFFFF",
  },
});