import { useId } from "react";
import Svg, { Circle, ClipPath, Defs, G, Path, Polygon, Rect } from "react-native-svg";
import { scale, verticalScale } from "../../utils/responsive";

const FLAG_W = scale(28);
const FLAG_H = verticalScale(20);

type FlagProps = {
  width?: number;
  height?: number;
  radius?: number;
};

const UZ_STAR_ROWS: { y: number; xs: number[] }[] = [
  { y: 17, xs: [165, 195, 225] },
  { y: 40, xs: [135, 165, 195, 225] },
  { y: 63, xs: [105, 135, 165, 195, 225] },
];

function starPoints(cx: number, cy: number, r: number): string {
  const inner = r * 0.382;
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(" ");
}

export function FlagUzbekistan({ width = FLAG_W, height = FLAG_H, radius = 2 }: FlagProps) {
  const clipId = `uz-flag-${useId().replace(/:/g, "")}`;
  return (
    <Svg width={width} height={height} viewBox="0 0 500 250" preserveAspectRatio="none">
      <Defs>
        <ClipPath id={clipId}>
          <Rect x={0} y={0} width={500} height={250} rx={(radius * 500) / width} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clipId})`}>
        <Rect x={0} y={0} width={500} height={250} fill="#FFFFFF" />
        <Rect x={0} y={0} width={500} height={80} fill="#0099B5" />
        <Rect x={0} y={80} width={500} height={6} fill="#CE1126" />
        <Rect x={0} y={164} width={500} height={6} fill="#CE1126" />
        <Rect x={0} y={170} width={500} height={80} fill="#1EB53A" />
        <Circle cx={62} cy={40} r={28} fill="#FFFFFF" />
        <Circle cx={73} cy={40} r={25} fill="#0099B5" />
        {UZ_STAR_ROWS.flatMap((row) =>
          row.xs.map((x) => <Polygon key={`${x}-${row.y}`} points={starPoints(x, row.y, 9)} fill="#FFFFFF" />),
        )}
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
