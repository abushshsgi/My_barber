import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { useShellTheme } from "../../lib/useShellTheme";
import { SETTINGS_SCREEN_BG } from "../../theme/settings-premium";
import { COMPONENT_DIMENSIONS, SPACING } from "../../theme/mobile-tokens";
import { scale, verticalScale } from "../../utils/responsive";
import { AppStatusBar, safeTop } from "./AppStatusBar";
import { AppText } from "./AppText";
import { NativeBackButton, NativeBackSpacer } from "./NativeBackButton";

type Props = {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
  backAccessibilityLabel?: string;
  /** Default: Settings premium fon. About va boshqa stack sahifalar uchun. */
  backgroundColor?: string;
  /** Pastki chiziq (About va hujjat sahifalari). */
  borderBottomColor?: string;
};

/** Settings hub va stack sahifalari — minimal 36dp orqaga, markaziy navigationTitle. */
export function SettingsNavigationHeader({
  title,
  onBack,
  right,
  backAccessibilityLabel,
  backgroundColor,
  borderBottomColor,
}: Props) {
  const insets = useSafeAreaInsets();
  const pal = useShellTheme();
  const morph = useMorphAppearance();
  const topPad = safeTop(insets.top);
  const settingsBg = backgroundColor ?? SETTINGS_SCREEN_BG[morph.colors.theme];
  const divider = borderBottomColor ?? pal.border;

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: topPad,
          backgroundColor: settingsBg,
          borderBottomWidth: borderBottomColor ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: borderBottomColor ? divider : undefined,
        },
      ]}
    >
      <AppStatusBar style={pal.status} />
      <View style={styles.row}>
        <View style={styles.side}>
          {onBack ? (
            <NativeBackButton
              onPress={onBack}
              accessibilityLabel={backAccessibilityLabel}
              color={pal.fg}
              backgroundColor={pal.card}
            />
          ) : (
            <NativeBackSpacer />
          )}
        </View>
        <AppText
          variant="navigationTitle"
          colorRole="primary"
          style={styles.title}
          numberOfLines={1}
          allowFontScaling
          maxFontSizeMultiplier={2}
        >
          {title}
        </AppText>
        <View style={[styles.side, styles.sideTrailing]}>
          {right ?? <NativeBackSpacer />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: scale(SPACING.screen),
    minHeight: verticalScale(48),
  },
  side: {
    width: scale(48),
    alignItems: "flex-start",
    justifyContent: "center",
  },
  sideTrailing: {
    alignItems: "flex-end",
  },
  title: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    textAlign: "center",
    letterSpacing: -0.2,
  },
});