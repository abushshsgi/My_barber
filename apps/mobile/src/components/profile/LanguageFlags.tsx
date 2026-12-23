import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { scale, verticalScale } from "../../utils/responsive";

const FLAG_W = scale(28);
const FLAG_H = verticalScale(20);

type FlagProps = {
  width?: number;
  height?: number;
};

/** O‘zbekiston — 28×20, dekorativ (matn accessibilityLanguage qatori orqali). */
export function FlagUzbekistan({ width = FLAG_W, height = FLAG_H }: FlagProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 20" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width={28} height={20} rx={2} fill="#1EB2E8" />
      <Rect y={6.67} width={28} height={6.66} fill="#FFFFFF" />
      <Rect y={13.33} width={28} height={6.67} fill="#1FB53A" />
      <Rect y={6.4} width={28} height={0.35} fill="#CE1126" />
      <Rect y={13.05} width={28} height={0.35} fill="#CE1126" />
      <Rect x={4} y={5.5} width={6.5} height={9} fill="#FFFFFF" />
      <Path
        d="M6.2 10a2.1 2.1 0 0 1 4.1 0.55 1.45 1.45 0 1 0 0 2.9 2.45 2.45 0 1 1-4.1-3.45Z"
        fill="#1EB2E8"
      />
      <G fill="#FFFFFF">
        <Circle cx={11.2} cy={7.4} r={0.55} />
        <Circle cx={12.1} cy={8.7} r={0.5} />
        <Circle cx={11.9} cy={10.3} r={0.5} />
        <Circle cx={10.7} cy={11.2} r={0.45} />
      </G>
    </Svg>
  );
}

export function FlagRussia({ width = FLAG_W, height = FLAG_H }: FlagProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 20" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width={28} height={20} rx={2} fill="#FFFFFF" />
      <Rect y={6.67} width={28} height={6.66} fill="#0039A6" />
      <Rect y={13.33} width={28} height={6.67} fill="#D52B1E" />
    </Svg>
  );
}

export function FlagUnitedKingdom({ width = FLAG_W, height = FLAG_H }: FlagProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 20" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width={28} height={20} rx={2} fill="#012169" />
      <Path d="M0 0 L28 20 M28 0 L0 20" stroke="#FFFFFF" strokeWidth={3.2} />
      <Path d="M0 0 L28 20 M28 0 L0 20" stroke="#C8102E" strokeWidth={1.6} />
      <Path d="M14 0 V20 M0 10 H28" stroke="#FFFFFF" strokeWidth={5.5} />
      <Path d="M14 0 V20 M0 10 H28" stroke="#C8102E" strokeWidth={3.2} />
    </Svg>
  );
}