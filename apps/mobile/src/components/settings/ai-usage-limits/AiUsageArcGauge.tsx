import { useEffect, useMemo } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { AppText } from "../../ui/AppText";
import type { AiChatGaugeState } from "../../../lib/ai-usage-chat-gauge";
import { appFontSemibold } from "../../../theme/app-font";
import { moderateScale, scale } from "../../../utils/responsive";
import {
  GAUGE_ARC_D,
  GAUGE_ARC_LENGTH,
  GAUGE_LAYOUT,
  GAUGE_STROKE,
  GAUGE_VIEWBOX,
} from "./ai-usage-arc-gauge-geometry";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const MAX_WIDTH = scale(300);
const GAUGE_ANIM_MS = 350;
const PCT_FONT_VB = 48;
const PCT_LINE_HEIGHT_VB = 52;
const STATUS_LINE_HEIGHT_VB = 16;
const LABEL_LINE_HEIGHT_VB = 14;

type Palette = {
  theme: "light" | "dark";
  track: string;
  fg: string;
  muted: string;
};

type Props = {
  gauge: AiChatGaugeState;
  planPillLabel: string;
  palette: Palette;
};

/** Matn baseline ini RN `top` qiymatiga (viewBox o‘lchovlarida) */
function topFromBaseline(baselineY: number, lineHeight: number, sy: number): number {
  return baselineY * sy - lineHeight * 0.78;
}

function gaugeDimensions(windowWidth: number) {
  const w = Math.min(windowWidth - scale(32), MAX_WIDTH);
  const h = (w * GAUGE_VIEWBOX.h) / GAUGE_VIEWBOX.w;
  const sx = w / GAUGE_VIEWBOX.w;
  const sy = h / GAUGE_VIEWBOX.h;
  return { w, h, sx, sy };
}

export function AiUsageArcGauge({ gauge, planPillLabel, palette }: Props) {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const { w, h, sx, sy } = useMemo(() => gaugeDimensions(windowWidth), [windowWidth]);
  const reduced = useReducedMotion();
  const progress = useSharedValue(gauge.displayPct / 100);

  const activeStroke = palette.theme === "dark" ? "#FFFFFF" : "#111111";
  const trackStroke = palette.theme === "dark" ? "#303030" : "#EDEDED";
  const pillBg = palette.theme === "dark" ? "#242424" : "#F4F4F4";

  const textLayout = useMemo(() => {
    const pctFont = PCT_FONT_VB * sx;
    const pctLineHeight = PCT_LINE_HEIGHT_VB * sx;
    const statusLineHeight = STATUS_LINE_HEIGHT_VB * sx;
    const labelLineHeight = LABEL_LINE_HEIGHT_VB * sx;
    return {
      pctFont,
      pctLineHeight,
      pctTop: topFromBaseline(GAUGE_LAYOUT.pctBaselineY, pctLineHeight, sy),
      statusTop: topFromBaseline(GAUGE_LAYOUT.statusBaselineY, statusLineHeight, sy),
      labelsTop: topFromBaseline(GAUGE_LAYOUT.labelsBaselineY, labelLineHeight, sy),
      leftLabelX: GAUGE_LAYOUT.endpointLeftX * sx,
      rightLabelX: GAUGE_LAYOUT.endpointRightX * sx,
    };
  }, [sx, sy]);

  const showActiveStroke =
    !gauge.unlimited &&
    !gauge.unknown &&
    !gauge.zeroEntitlement &&
    (gauge.displayPct > 0 || gauge.overage);

  useEffect(() => {
    const target = gauge.unlimited ? 0 : gauge.displayPct / 100;
    if (reduced) {
      progress.value = target;
      return;
    }
    progress.value = withTiming(target, {
      duration: GAUGE_ANIM_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [gauge.displayPct, gauge.unlimited, progress, reduced]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: GAUGE_ARC_LENGTH * (1 - progress.value),
  }));

  const centerLabel = gauge.unlimited
    ? "∞"
    : gauge.unknown
      ? "—"
      : `${gauge.displayPct}%`;

  const a11yLabel = gauge.unlimited
    ? t("chat.settings.gaugeA11yUnlimited")
    : gauge.unknown
      ? t("chat.settings.gaugeA11yUnknown")
      : t("chat.settings.gaugeA11yPercent", { pct: gauge.displayPct });

  return (
    <View style={styles.wrap}>
      <AppText variant="metadata" colorRole="secondary" style={styles.sectionTitle}>
        {t("chat.settings.aiChatUsage")}
      </AppText>
      <View
        style={[styles.gaugeBox, { width: w, height: h }]}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={a11yLabel}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: gauge.unlimited ? undefined : gauge.displayPct,
          text: centerLabel,
        }}
      >
        <Svg
          width={w}
          height={h}
          viewBox={`0 0 ${GAUGE_VIEWBOX.w} ${GAUGE_VIEWBOX.h}`}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Path
            d={GAUGE_ARC_D}
            stroke={trackStroke}
            strokeWidth={GAUGE_STROKE}
            fill="none"
            strokeLinecap="round"
          />
          {showActiveStroke ? (
            <AnimatedPath
              d={GAUGE_ARC_D}
              stroke={activeStroke}
              strokeWidth={GAUGE_STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${GAUGE_ARC_LENGTH} ${GAUGE_ARC_LENGTH}`}
              animatedProps={animatedProps}
            />
          ) : null}
        </Svg>

        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <AppText
            style={[
              styles.pct,
              {
                color: palette.fg,
                fontSize: textLayout.pctFont,
                lineHeight: textLayout.pctLineHeight,
                letterSpacing: textLayout.pctFont * -0.025,
                top: textLayout.pctTop,
                left: 0,
                right: 0,
              },
            ]}
            allowFontScaling
            maxFontSizeMultiplier={2}
          >
            {centerLabel}
          </AppText>
          <AppText
            variant="caption"
            colorRole="secondary"
            style={[
              styles.status,
              {
                top: textLayout.statusTop,
                left: scale(8),
                right: scale(8),
              },
            ]}
            allowFontScaling
            maxFontSizeMultiplier={2}
            numberOfLines={3}
          >
            {t(gauge.statusKey)}
          </AppText>
          <View
            style={[
              styles.endpointLabel,
              { top: textLayout.labelsTop, left: textLayout.leftLabelX },
            ]}
          >
            <AppText variant="caption" colorRole="secondary">
              0%
            </AppText>
          </View>
          <View
            style={[
              styles.endpointLabel,
              { top: textLayout.labelsTop, left: textLayout.rightLabelX },
            ]}
          >
            <AppText variant="caption" colorRole="secondary">
              100%
            </AppText>
          </View>
        </View>
      </View>
      <View style={[styles.pill, { backgroundColor: pillBg }]}>
        <AppText variant="metadata" colorRole="primary" numberOfLines={2}>
          {planPillLabel}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    gap: scale(8),
  },
  sectionTitle: {
    alignSelf: "stretch",
    textAlign: "center",
  },
  gaugeBox: {
    alignSelf: "center",
  },
  pct: {
    position: "absolute",
    ...appFontSemibold,
    textAlign: "center",
  },
  status: {
    position: "absolute",
    textAlign: "center",
  },
  endpointLabel: {
    position: "absolute",
    transform: [{ translateX: "-50%" }],
    alignItems: "center",
  },
  pill: {
    borderRadius: moderateScale(999),
    paddingHorizontal: scale(14),
    paddingVertical: scale(6),
    maxWidth: "100%",
    alignSelf: "center",
  },
});