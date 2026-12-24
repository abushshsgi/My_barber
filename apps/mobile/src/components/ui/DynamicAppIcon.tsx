import type { StyleProp, ViewStyle } from "react-native";
import { IONICON_TO_APP } from "../../lib/ionicon-map";
import { IONICON_FALLBACK_ALLOWLIST } from "../../lib/ionicon-allowlist";
import type { AppIconSize } from "../../lib/app-icons";
import { iconSizeFromPx, strokeVariantForIcon } from "../../lib/icon-size";
import { AppIcon } from "./AppIcon";
import { Ionicon } from "./Ionicon";

type Props = {
  name: string;
  size?: AppIconSize | number;
  color: string;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Resolves legacy Ionicons glyph names to Lucide AppIcon when mapped. */
export function DynamicAppIcon({ name, size = "settings", color, active, style }: Props) {
  const mapped = IONICON_TO_APP[name];
  if (mapped && !IONICON_FALLBACK_ALLOWLIST.has(name)) {
    const resolved = typeof size === "number" ? iconSizeFromPx(size) : size;
    return (
      <AppIcon
        name={mapped}
        size={resolved}
        color={color}
        strokeVariant={strokeVariantForIcon(name)}
        strokeWidth={active ? 2 : undefined}
        style={style}
      />
    );
  }
  const px = typeof size === "number" ? size : undefined;
  return (
    <Ionicon
      name={name}
      size={px ?? (typeof size === "string" ? size : "settings")}
      color={color}
      active={active}
      style={style}
    />
  );
}