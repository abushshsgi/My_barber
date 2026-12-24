import { Text, type TextProps, type TextStyle } from "react-native";
import { useShellTheme } from "../../lib/useShellTheme";
import { typographyStyle, type TypographyToken } from "../../theme/typography";

type ColorRole = "primary" | "secondary" | "inherit";

type Props = TextProps & {
  variant?: TypographyToken;
  colorRole?: ColorRole;
  /** Optional pixel scaler (e.g. Morf `fs`). */
  scaleText?: (size: number) => number;
};

export function AppText({
  variant = "body",
  colorRole = "inherit",
  scaleText,
  style,
  maxFontSizeMultiplier,
  ...rest
}: Props) {
  const pal = useShellTheme();
  const base = typographyStyle(variant, scaleText);
  const colorStyle: TextStyle | undefined =
    colorRole === "primary"
      ? { color: pal.fg }
      : colorRole === "secondary"
        ? { color: pal.muted }
        : undefined;

  return (
    <Text
      style={[base, colorStyle, style]}
      allowFontScaling
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? 2}
      {...rest}
    />
  );
}