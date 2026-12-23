import type { TextStyle } from "react-native";
import { TYPOGRAPHY_TOKENS, type TypographyToken } from "@mybarber/shared/design-system";
import { interFontFamilyForWeight } from "./app-font";
import { fontSize as responsiveFontSize } from "../utils/responsive";

export type { TypographyToken };

export function typographyStyle(
  variant: TypographyToken,
  scale: (n: number) => number = responsiveFontSize,
): TextStyle {
  const token = TYPOGRAPHY_TOKENS[variant];
  return {
    fontSize: scale(token.fontSize),
    lineHeight: scale(token.lineHeight),
    fontFamily: interFontFamilyForWeight(token.fontWeight),
  };
}