import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { AppLang } from "../../i18n/config";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { useShellTheme } from "../../lib/useShellTheme";
import { AppIcon } from "../ui/AppIcon";
import { AppText } from "../ui/AppText";
import { PressableFeedback } from "../ui/PressableFeedback";
import {
  SETTINGS_GROUP_BORDER,
  SETTINGS_GROUP_DIVIDER,
  SETTINGS_SCREEN_BG,
} from "../../theme/settings-premium";
import { SPACING } from "../../theme/mobile-tokens";
import { scale, verticalScale } from "../../utils/responsive";
import { FlagRussia, FlagUnitedKingdom, FlagUzbekistan } from "./LanguageFlags";

const LANGS: {
  id: AppLang;
  nativeKey: "profile.languageUzNative" | "profile.languageRuNative" | "profile.languageEnNative";
  localizedKey: "profile.languageUz" | "profile.languageRu" | "profile.languageEn";
  Flag: ComponentType<{ width?: number; height?: number }>;
  a11yLang: string;
}[] = [
  {
    id: "uz",
    nativeKey: "profile.languageUzNative",
    localizedKey: "profile.languageUz",
    Flag: FlagUzbekistan,
    a11yLang: "uz",
  },
  {
    id: "ru",
    nativeKey: "profile.languageRuNative",
    localizedKey: "profile.languageRu",
    Flag: FlagRussia,
    a11yLang: "ru",
  },
  {
    id: "en",
    nativeKey: "profile.languageEnNative",
    localizedKey: "profile.languageEn",
    Flag: FlagUnitedKingdom,
    a11yLang: "en",
  },
];

const FLAG_COL = scale(32);
const FLAG_TEXT_GAP = scale(12);
const ROW_H = verticalScale(64);
const GROUP_RADIUS = scale(16);
const TRAILING_COL = scale(28);

type Props = {
  selected: AppLang;
  onSelect: (lang: AppLang) => void;
  /** Galereya — til o‘zgartirmasdan ko‘rsatish. */
  preview?: boolean;
};

export function LanguageSettingsPanel({ selected, onSelect, preview }: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const morph = useMorphAppearance();
  const themeKey = morph.colors.theme;
  const groupBg = SETTINGS_SCREEN_BG[themeKey];
  const groupBorder = SETTINGS_GROUP_BORDER[themeKey];
  const dividerColor = SETTINGS_GROUP_DIVIDER[themeKey];

  const dividerInset = scale(SPACING.iconText) + FLAG_COL + FLAG_TEXT_GAP;

  return (
    <View style={styles.stack}>
      <View style={styles.intro}>
        <AppText variant="heading" colorRole="primary" allowFontScaling maxFontSizeMultiplier={2}>
          {t("profile.languageScreenHeading")}
        </AppText>
        <AppText
          variant="secondary"
          colorRole="secondary"
          style={styles.description}
          allowFontScaling
          maxFontSizeMultiplier={2}
        >
          {t("profile.languageScreenDescription")}
        </AppText>
      </View>

      <View
        style={[
          styles.group,
          { backgroundColor: groupBg, borderColor: groupBorder },
        ]}
      >
        {LANGS.map((item, index) => {
          const isSelected = selected === item.id;
          const last = index === LANGS.length - 1;
          const nativeLabel = t(item.nativeKey);
          const localizedLabel = t(item.localizedKey);
          const Flag = item.Flag;

          const row = (
            <View style={styles.row}>
              <View style={styles.flagCol}>
                <Flag />
              </View>
              <View style={styles.textCol}>
                <AppText variant="rowLabel" colorRole="primary" allowFontScaling maxFontSizeMultiplier={2}>
                  {nativeLabel}
                </AppText>
                <AppText
                  variant="metadata"
                  colorRole="secondary"
                  style={styles.secondaryLabel}
                  allowFontScaling
                  maxFontSizeMultiplier={2}
                >
                  {localizedLabel}
                </AppText>
              </View>
              <View style={styles.trailingCol}>
                {isSelected ? (
                  <AppIcon name="check" size="button" color={pal.fg} strokeVariant="ui" />
                ) : null}
              </View>
            </View>
          );

          return (
            <View key={item.id}>
              {preview ? (
                row
              ) : (
                <PressableFeedback
                  onPress={() => onSelect(item.id)}
                  pressedOpacity={0.92}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${nativeLabel}, ${localizedLabel}`}
                  accessibilityLanguage={item.a11yLang}
                >
                  {row}
                </PressableFeedback>
              )}
              {!last ? (
                <View style={[styles.dividerWrap, { paddingLeft: dividerInset }]}>
                  <View style={[styles.divider, { backgroundColor: dividerColor }]} />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={styles.infoRow}>
        <AppIcon name="info" size="chevron" color={pal.muted} strokeVariant="ui" />
        <AppText
          variant="metadata"
          colorRole="secondary"
          style={styles.infoText}
          allowFontScaling
          maxFontSizeMultiplier={2}
        >
          {t("profile.languageScreenAutoApply")}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    width: "100%",
  },
  intro: {
    gap: verticalScale(8),
    marginBottom: verticalScale(24),
  },
  description: {
    marginTop: 0,
  },
  group: {
    borderRadius: GROUP_RADIUS,
    borderWidth: 1,
    overflow: "hidden",
    paddingVertical: verticalScale(SPACING.micro),
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: ROW_H,
    paddingHorizontal: scale(SPACING.iconText),
    gap: FLAG_TEXT_GAP,
  },
  flagCol: {
    width: FLAG_COL,
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: verticalScale(4),
  },
  secondaryLabel: {
    marginTop: 0,
  },
  trailingCol: {
    width: TRAILING_COL,
    alignItems: "center",
    justifyContent: "center",
  },
  dividerWrap: {
    paddingRight: scale(SPACING.iconText),
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: "100%",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: scale(8),
    marginTop: verticalScale(20),
  },
  infoText: {
    flex: 1,
    minWidth: 0,
  },
});