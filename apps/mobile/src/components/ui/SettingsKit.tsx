import { ReactNode, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppSwitch } from "./AppSwitch";
import { isAppIconName, type AppIconName } from "../../lib/app-icons";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import type { MorphPalette } from "../../theme/morph-appearance";
import { typographyStyle } from "../../theme/typography";
import { AppIcon } from "./AppIcon";
import { NavChevron } from "./NavChevron";
import { PressableFeedback } from "./PressableFeedback";
import {
  SETTINGS_GROUP_BORDER,
  SETTINGS_GROUP_DIVIDER,
} from "../../theme/settings-premium";
import { COMPONENT_DIMENSIONS, SPACING } from "../../theme/mobile-tokens";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type RowProps = {
  title: string;
  subtitle?: string;
  icon?: AppIconName | string;
  iconDark?: boolean;
  darkText?: boolean;
  /** Gray tile behind icon — use sparingly (e.g. dark promo rows). */
  iconInTile?: boolean;
  trailing?: ReactNode;
  badge?: number;
  onPress?: () => void;
  last?: boolean;
  destructive?: boolean;
  morph?: boolean;
  /** Morf hub — Variant 1 inset dividers, 1dp border, no tiles. */
  minimalPremium?: boolean;
};

export function SettingsRow({
  title,
  subtitle,
  icon,
  iconDark,
  darkText,
  iconInTile,
  trailing,
  badge,
  onPress,
  last,
  destructive,
  morph,
  minimalPremium,
}: RowProps) {
  const { pal, styles, dividerColor } = useKitTheme(morph, minimalPremium);
  const showTile = minimalPremium ? false : (iconInTile ?? Boolean(iconDark));

  const rowInner = (
    <>
      {icon ? (
        showTile ? (
          <View style={[styles.iconWrap, iconDark && styles.iconDark]}>
            {renderLeadingIcon(icon, pal, iconDark, darkText, destructive)}
          </View>
        ) : (
          <View style={styles.iconPlain}>
            {renderLeadingIcon(icon, pal, iconDark, darkText, destructive)}
          </View>
        )
      ) : null}
      <View style={styles.textCol}>
        <Text
          style={[
            styles.title,
            darkText && styles.titleDark,
            destructive && styles.destructive,
          ]}
          allowFontScaling={minimalPremium}
          maxFontSizeMultiplier={minimalPremium ? 2 : undefined}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.subtitle, darkText && styles.subtitleDark]}
            allowFontScaling={minimalPremium}
            maxFontSizeMultiplier={minimalPremium ? 2 : undefined}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge != null && badge > 0 ? (
        <View style={[styles.badge, darkText && styles.badgeOnDark]}>
          <Text style={[styles.badgeText, darkText && styles.badgeTextOnDark]}>
            {badge > 99 ? "99+" : badge}
          </Text>
        </View>
      ) : null}
      {trailing ??
        (onPress ? (
          <NavChevron
            morph={minimalPremium}
            color={darkText ? "rgba(255,255,255,0.55)" : pal.muted}
          />
        ) : null)}
    </>
  );

  const row = (
    <View
      style={[
        styles.row,
        !minimalPremium && !last && styles.rowBorder,
        !minimalPremium && darkText && styles.rowDarkBorder,
      ]}
    >
      {rowInner}
    </View>
  );

  const pressable = onPress ? (
    <PressableFeedback onPress={onPress} pressedOpacity={0.92} style={styles.pressableRow}>
      {row}
    </PressableFeedback>
  ) : (
    row
  );

  if (minimalPremium) {
    return (
      <View style={styles.itemWrap}>
        {pressable}
        {!last && dividerColor ? (
          <View style={styles.insetDividerRow}>
            <View style={[styles.insetDivider, { backgroundColor: dividerColor }]} />
          </View>
        ) : null}
      </View>
    );
  }

  return pressable;
}

function renderLeadingIcon(
  icon: AppIconName | string,
  pal: ShellTheme,
  iconDark?: boolean,
  darkText?: boolean,
  destructive?: boolean,
) {
  if (typeof icon === "string" && !isAppIconName(icon)) {
    if (/^\p{Regional_Indicator}{2}$/u.test(icon)) {
      return <Text style={stylesEmoji.flagText}>{icon}</Text>;
    }
    return null;
  }
  const color = destructive
    ? pal.destructive
    : iconDark || darkText
      ? pal.onAccent
      : pal.fg;
  return <AppIcon name={icon as AppIconName} size="settings" color={color} strokeVariant="ui" />;
}

export function SettingsGroup({
  title,
  children,
  dark,
  morph,
  minimalPremium,
}: {
  title?: string;
  children: ReactNode;
  dark?: boolean;
  morph?: boolean;
  minimalPremium?: boolean;
}) {
  const { styles } = useKitTheme(morph, minimalPremium);
  return (
    <View style={styles.groupWrap}>
      {title && !minimalPremium ? <Text style={styles.groupTitle}>{title}</Text> : null}
      <View style={[styles.group, dark && styles.groupDark]}>{children}</View>
    </View>
  );
}

export function ToggleRow({
  title,
  value,
  onValueChange,
  last,
}: {
  title: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  last?: boolean;
}) {
  const { styles } = useKitTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.textCol}>
        <Text style={styles.title} allowFontScaling maxFontSizeMultiplier={2}>
          {title}
        </Text>
        <Text style={styles.subtitle} allowFontScaling maxFontSizeMultiplier={2}>
          {value ? t("common.on") : t("common.off")}
        </Text>
      </View>
      <AppSwitch value={value} onValueChange={onValueChange} accessibilityLabel={title} />
    </View>
  );
}

function morphPaletteToShell(colors: MorphPalette): ShellTheme {
  const onAccent = colors.status === "light" ? "#FFFFFF" : "#111111";
  return {
    morph: true,
    bg: colors.bg,
    fg: colors.fg,
    muted: colors.muted,
    surface: colors.card,
    card: colors.card,
    border: colors.line,
    accent: colors.accent,
    iconTile: colors.iconTile,
    destructive: colors.destructive,
    onAccent,
    status: colors.status,
    fs: (size: number) => size,
    font: { fontFamily: "Inter_400Regular" },
  };
}

const MINIMAL_GROUP_BORDER = SETTINGS_GROUP_BORDER;
const MINIMAL_DIVIDER = SETTINGS_GROUP_DIVIDER;
const MINIMAL_ICON_COL = 24;

function rowDividerInsetPx() {
  return scale(SPACING.iconText) + scale(MINIMAL_ICON_COL) + moderateScale(SPACING.iconText);
}

function useKitTheme(morph?: boolean, minimalPremium?: boolean) {
  const shellPal = useShellTheme();
  const morphPal = useMorphAppearance();
  const pal = morph ? morphPaletteToShell(morphPal.colors) : shellPal;
  const themeKey = morph ? morphPal.colors.theme : "light";
  const dividerColor =
    minimalPremium && morph
      ? MINIMAL_DIVIDER[themeKey]
      : undefined;
  const styles = useMemo(
    () => createKitStyles(pal, morph, minimalPremium, themeKey),
    [
      pal.bg,
      pal.fg,
      pal.muted,
      pal.card,
      pal.border,
      pal.iconTile,
      pal.onAccent,
      morph,
      minimalPremium,
      themeKey,
    ],
  );
  return { pal, styles, dividerColor };
}

const stylesEmoji = StyleSheet.create({
  flagText: { fontSize: 20 },
});

function createKitStyles(
  pal: ShellTheme,
  morph?: boolean,
  minimalPremium?: boolean,
  themeKey: "light" | "dark" = "light",
) {
  const minimal = Boolean(minimalPremium && morph);
  const sectionLabel = typographyStyle("sectionLabel", (n) => fontSize(n));
  const titleStyle = typographyStyle(
    minimal ? "rowLabel" : morph ? "body" : "rowLabel",
    (n) => fontSize(n),
  );
  const subtitleStyle = typographyStyle("metadata", (n) => fontSize(n));
  const badgeStyle = typographyStyle("caption", (n) => fontSize(n));
  const minimalBg = themeKey === "dark" ? "#101010" : "#FFFFFF";
  const minimalBorder = MINIMAL_GROUP_BORDER[themeKey];

  return StyleSheet.create({
  groupWrap: {
    marginBottom: verticalScale(SPACING.iconText),
  },
  itemWrap: {
    width: "100%",
  },
  insetDividerRow: {
    paddingLeft: rowDividerInsetPx(),
    paddingRight: scale(SPACING.iconText),
  },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    width: "100%",
  },
  groupTitle: {
    ...sectionLabel,
    marginBottom: verticalScale(8),
    marginLeft: scale(morph ? 0 : 4),
    letterSpacing: morph ? 0.4 : 0.6,
    textTransform: morph ? "none" : "uppercase",
    color: pal.muted,
  },
  group: minimal
    ? {
        backgroundColor: minimalBg,
        borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
        overflow: "hidden",
        borderWidth: 1,
        borderColor: minimalBorder,
        paddingVertical: verticalScale(SPACING.micro),
        shadowOpacity: 0,
        elevation: 0,
      }
    : morph
      ? {
          backgroundColor: "transparent",
          borderRadius: 0,
          overflow: "visible",
          borderWidth: 0,
          borderColor: "transparent",
          shadowOpacity: 0,
          elevation: 0,
        }
      : {
          backgroundColor: pal.card,
          borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
          overflow: "hidden",
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: pal.border,
          paddingVertical: verticalScale(SPACING.micro),
          shadowOpacity: 0,
          elevation: 0,
        },
  groupDark: {
    backgroundColor: pal.card,
    borderColor: pal.border,
    shadowOpacity: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
    paddingHorizontal: scale(SPACING.iconText),
    paddingVertical: verticalScale(2),
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: pal.border,
  },
  pressableRow: {
    borderRadius: 0,
  },
  pressed: {
    backgroundColor: pal.morph ? "rgba(0,0,0,0.04)" : "#F5F5F5",
  },
  iconPlain: {
    width: scale(minimal ? MINIMAL_ICON_COL : 28),
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    width: scale(36),
    height: scale(36),
    borderRadius: moderateScale(12),
    backgroundColor: pal.iconTile,
    alignItems: "center",
    justifyContent: "center",
  },
  iconDark: {
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...titleStyle,
    color: pal.fg,
  },
  titleDark: {
    color: "#FFFFFF",
  },
  subtitle: {
    ...subtitleStyle,
    marginTop: verticalScale(2),
    color: pal.muted,
  },
  subtitleDark: {
    color: "rgba(255,255,255,0.7)",
  },
  destructive: {
    color: pal.destructive,
  },
  badge: {
    minWidth: scale(22),
    height: verticalScale(22),
    borderRadius: moderateScale(11),
    paddingHorizontal: scale(6),
    backgroundColor: pal.fg,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeOnDark: {
    backgroundColor: "#FFFFFF",
  },
  badgeText: {
    ...badgeStyle,
    color: pal.onAccent,
  },
  badgeTextOnDark: {
    color: "#111111",
  },
  rowDarkBorder: {
    borderBottomColor: "rgba(255,255,255,0.12)",
  },
  });
}