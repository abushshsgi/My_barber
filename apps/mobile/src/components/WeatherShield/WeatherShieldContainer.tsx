import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../ui/DynamicAppIcon";
import { Image } from "expo-image";
import { useMemo } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { WeatherShieldState } from "../../types/weatherShield";
import { SHIELD_IMAGES } from "../../services/weatherRecommendationEngine";
import { shellChrome, useShellTheme, type ShellChrome } from "../../lib/useShellTheme";
import { appFontRegular, appFontSemibold, appFontBold } from "../../theme/app-font";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";
import { RecommendationCard } from "./RecommendationCard";

type Props = {
  state: WeatherShieldState;
  doneIds?: Set<string>;
  onToggleDone?: (id: string) => void;
};

/** Soft Paper header + ixcham kartalar + bajarildi checkbox. */
export function WeatherShieldContainer({ state, doneIds, onToggleDone }: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const colors = shellChrome(pal);
  styles = useMemo(
    () => createShieldStyles(colors),
    [colors.bg, colors.fg, colors.muted, colors.surface, colors.promo, colors.border],
  );
  const { width } = useWindowDimensions();
  const { recommendations, loading, error } = state;
  const hairOnly = recommendations.filter((r) => r.type !== "style");
  const [featured, ...rest] = hairOnly;
  const tileGap = moderateScale(8);
  const tileW = (width - scale(16) * 2 - tileGap) / 2;
  const tiles = rest.slice(0, 4);
  const steps = rest.slice(4);
  const doneCount = hairOnly.filter((r) => doneIds?.has(r.id)).length;
  const topAlert = state.activeAlerts[0];

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Image
            source={SHIELD_IMAGES.headerShield}
            style={styles.headerImg}
            contentFit="cover"
          />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>{t("weather.shieldTitle")}</Text>
          <Text style={styles.title}>{t("weather.hairProtection")}</Text>
          <Text style={styles.dayHint}>{t("weather.dailyHint")}</Text>
        </View>
        <View style={styles.headerRight}>
          {topAlert ? (
            <View style={styles.alertPill}>
              <AppIcon name="sun" size="inline" color={colors.fg} strokeVariant="ui" />
              <Text style={styles.alertText} numberOfLines={1}>
                {topAlert.label}
              </Text>
            </View>
          ) : null}
          {hairOnly.length > 0 ? (
            <Text style={styles.progress}>
              {doneCount}/{hairOnly.length}
            </Text>
          ) : null}
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!loading && hairOnly.length === 0 ? (
        <View style={styles.empty}>
          <AppIcon name="verified" size="button" color={colors.muted} strokeVariant="ui" />
          <Text style={styles.emptyTitle}>{t("weather.noProtectionNeeded")}</Text>
          <Text style={styles.emptySub}>
            {t("weather.noProtectionSub")}
          </Text>
        </View>
      ) : (
        <View style={styles.body}>
          {featured ? (
            <RecommendationCard
              item={featured}
              index={0}
              variant="featured"
              done={doneIds?.has(featured.id)}
              onToggleDone={onToggleDone ? () => onToggleDone(featured.id) : undefined}
            />
          ) : null}

          {tiles.length > 0 ? (
            <View style={[styles.grid, { gap: tileGap }]}>
              {tiles.map((item, i) => (
                <RecommendationCard
                  key={item.id}
                  item={item}
                  index={i + 1}
                  variant="tile"
                  tileWidth={tileW}
                  done={doneIds?.has(item.id)}
                  onToggleDone={onToggleDone ? () => onToggleDone(item.id) : undefined}
                />
              ))}
            </View>
          ) : null}

          {steps.length > 0 ? (
            <View style={styles.timeline}>
              {steps.map((item, i) => (
                <RecommendationCard
                  key={item.id}
                  item={item}
                  index={i + 1 + tiles.length}
                  variant="step"
                  done={doneIds?.has(item.id)}
                  onToggleDone={onToggleDone ? () => onToggleDone(item.id) : undefined}
                />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

let styles = createShieldStyles({
  bg: "#FAFAFA",
  fg: "#111111",
  muted: "#737373",
  surface: "#FFFFFF",
  border: "rgba(17,17,17,0.12)",
  promo: "#F0F0F0",
  iconTile: "#F0F0F0",
  accent: "#111111",
  onAccent: "#FFFFFF",
  status: "dark",
});

function createShieldStyles(colors: ShellChrome) {
  return StyleSheet.create({
  root: { gap: moderateScale(10) },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(10),
    backgroundColor: colors.surface,
    borderRadius: moderateScale(16),
    paddingVertical: verticalScale(10),
    paddingHorizontal: scale(12),
  },
  headerIcon: {
    width: scale(40),
    height: scale(40),
    borderRadius: moderateScale(12),
    backgroundColor: colors.promo,
    overflow: "hidden",
  },
  headerImg: { width: "100%", height: "100%" },
  headerText: { flex: 1, minWidth: 0, gap: 1 },
  eyebrow: {
    ...appFontBold,
    fontSize: fontSize(10),
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  title: {
    ...appFontBold,
    fontSize: fontSize(15),
    color: colors.fg,
  },
  dayHint: {
    ...appFontSemibold,
    fontSize: fontSize(10),
    color: colors.muted,
    marginTop: 1,
  },
  headerRight: { alignItems: "flex-end", gap: 4, maxWidth: "42%" },
  alertPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.promo,
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(4),
    borderRadius: 999,
    maxWidth: "100%",
  },
  alertText: {
    ...appFontBold,
    flexShrink: 1,
    fontSize: fontSize(10),
    color: colors.fg,
  },
  progress: {
    ...appFontBold,
    fontSize: fontSize(11),
    color: colors.muted,
  },
  error: { ...appFontRegular, fontSize: fontSize(12), color: "#B91C1C" },
  body: { gap: moderateScale(8) },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  timeline: { gap: moderateScale(6) },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: moderateScale(16),
    padding: moderateScale(14),
    gap: 4,
  },
  emptyTitle: {
    ...appFontBold,
    fontSize: fontSize(13),
    color: colors.fg,
  },
  emptySub: {
    ...appFontRegular,
    fontSize: fontSize(12),
    lineHeight: fontSize(16),
    color: colors.muted,
  },
  });
}
