import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import {
  APP_ICONS,
  resolveIconSize,
  resolveIconStroke,
  type AppIconName,
  type AppIconSize,
} from "../../lib/app-icons";

type Props = {
  name: AppIconName;
  size?: AppIconSize;
  color: string;
  strokeVariant?: "ui" | "chevron" | "emptyState";
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
};

export function AppIcon({
  name,
  size = "button",
  color,
  strokeVariant = "ui",
  strokeWidth,
  style,
}: Props) {
  const Icon = APP_ICONS[name];
  if (!Icon) return null;
  const px = resolveIconSize(size);
  const stroke = resolveIconStroke(strokeVariant, strokeWidth);
  const glyph = <Icon size={px} color={color} strokeWidth={stroke} />;
  if (style) {
    return <View style={style}>{glyph}</View>;
  }
  return glyph;
}