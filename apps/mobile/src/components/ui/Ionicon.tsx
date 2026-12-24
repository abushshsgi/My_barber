import { Ionicons as ExpoIonicons } from "@expo/vector-icons";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { IONICON_TO_APP } from "../../lib/ionicon-map";
import { IONICON_FALLBACK_ALLOWLIST } from "../../lib/ionicon-allowlist";
import type { AppIconSize } from "../../lib/app-icons";
import { iconSizeFromPx, strokeVariantForIcon } from "../../lib/icon-size";
import { AppIcon } from "./AppIcon";

type GlyphName = keyof typeof ExpoIonicons.glyphMap;

type Props = {
  name: GlyphName | string;
  size?: number | AppIconSize;
  color: string;
  style?: StyleProp<TextStyle | ViewStyle>;
  /** Slightly heavier stroke when “filled/active” glyph was used in Ionicons. */
  active?: boolean;
};

/**
 * Drop-in Ionicons replacement — routes through AppIcon + Lucide when mapped.
 */
export function Ionicon({ name, size = "settings", color, style, active }: Props) {
  const mapped = IONICON_TO_APP[name];
  const allowFallback = IONICON_FALLBACK_ALLOWLIST.has(name);
  if (mapped && !allowFallback) {
    const resolvedSize =
      typeof size === "number" ? iconSizeFromPx(size) : size;
    const strokeVariant = strokeVariantForIcon(name);
    return (
      <AppIcon
        name={mapped}
        size={resolvedSize}
        color={color}
        strokeVariant={strokeVariant}
        strokeWidth={active ? 2 : undefined}
      />
    );
  }
  const fallbackPx = typeof size === "number" ? size : 22;
  return (
    <ExpoIonicons
      name={name as GlyphName}
      size={fallbackPx}
      color={color}
      style={style}
    />
  );
}

type IoniconComponent = typeof Ionicon & {
  glyphMap: typeof ExpoIonicons.glyphMap;
};

export const Ionicons = Object.assign(Ionicon, {
  glyphMap: ExpoIonicons.glyphMap,
}) as IoniconComponent;