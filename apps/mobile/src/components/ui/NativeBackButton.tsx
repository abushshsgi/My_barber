import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import type { AppIconName } from "../../lib/app-icons";
import { useShellTheme } from "../../lib/useShellTheme";
import { COMPONENT_DIMENSIONS } from "../../theme/mobile-tokens";
import { scale } from "../../utils/responsive";
import { AppIcon } from "./AppIcon";
import { PressableFeedback } from "./PressableFeedback";

/** 36dp vizual, ≥48dp touch (hitSlop 6). */
export const NATIVE_CIRCLE_HEADER = scale(COMPONENT_DIMENSIONS.smallIconButtonVisual);

const BACK_HIT_SLOP = 6;

type Props = {
  onPress: () => void;
  accessibilityLabel?: string;
  color?: string;
  backgroundColor?: string;
  forward?: boolean;
  /** @deprecated — barcha orqaga tugmalari endi bir xil dumaloq standart. */
  minimal?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function NativeBackButton({
  onPress,
  accessibilityLabel = "Orqaga",
  color,
  backgroundColor,
  forward = false,
  style,
}: Props) {
  const pal = useShellTheme();
  const iconColor = color ?? pal.fg;
  const tile = backgroundColor ?? pal.card;
  return (
    <PressableFeedback
      onPress={onPress}
      hitSlop={BACK_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      pressedScale={0.98}
      pressedOpacity={0.92}
      style={[
        styles.btnCircle,
        { backgroundColor: tile, borderColor: pal.border },
        style,
      ]}
    >
      <Ionicons
        name={forward ? "arrow-forward" : "arrow-back"}
        size={22}
        color={iconColor}
      />
    </PressableFeedback>
  );
}

export function NativeBackSpacer({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.spacer, style]} />;
}

type HeaderIconProps = {
  name: AppIconName;
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  backgroundColor?: string;
  iconSize?: "header" | "settingsHeader";
  style?: StyleProp<ViewStyle>;
};

/** Circular header action (e.g. Settings About). */
export function NativeHeaderIconButton({
  name,
  onPress,
  accessibilityLabel,
  color,
  backgroundColor,
  iconSize = "header",
  style,
}: HeaderIconProps) {
  const pal = useShellTheme();
  const iconColor = color ?? pal.fg;
  const tile = backgroundColor ?? pal.card;
  return (
    <PressableFeedback
      onPress={onPress}
      hitSlop={BACK_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      pressedScale={0.98}
      pressedOpacity={0.92}
      style={[
        styles.btnCircle,
        { backgroundColor: tile, borderColor: pal.border },
        style,
      ]}
    >
      <AppIcon name={name} size={iconSize} color={iconColor} strokeVariant="ui" />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  btnCircle: {
    width: NATIVE_CIRCLE_HEADER,
    height: NATIVE_CIRCLE_HEADER,
    borderRadius: NATIVE_CIRCLE_HEADER / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  spacer: {
    width: NATIVE_CIRCLE_HEADER,
    height: NATIVE_CIRCLE_HEADER,
  },
});