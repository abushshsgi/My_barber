import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { AppIconName } from "../../lib/app-icons";
import { AppIcon } from "../ui/AppIcon";
import { AppText } from "../ui/AppText";
import { AppSwitch } from "../ui/AppSwitch";
import {
  SETTINGS_GROUP_DIVIDER,
  SETTINGS_SCREEN_BG,
} from "../../theme/settings-premium";
import { COMPONENT_DIMENSIONS, SPACING } from "../../theme/mobile-tokens";
import { useShellTheme } from "../../lib/useShellTheme";
import { scale, verticalScale, moderateScale } from "../../utils/responsive";

type Props = {
  title: string;
  description?: string;
  icon?: AppIconName;
  value: boolean | null;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  last?: boolean;
  expandableDescription?: boolean;
  morph?: boolean;
};

export function SettingsSwitchRow({
  title,
  description,
  icon,
  value,
  onValueChange,
  disabled,
  last,
  expandableDescription,
  morph,
}: Props) {
  const pal = useShellTheme();
  const themeKey = pal.status;
  const divider = SETTINGS_GROUP_DIVIDER[themeKey];
  const [expanded, setExpanded] = useState(false);
  const showDesc = description && (!expandableDescription || expanded);

  const row = (
    <View style={styles.row}>
      {icon ? (
        <View style={styles.iconCol}>
          <AppIcon name={icon} size="settings" color={pal.fg} strokeVariant="ui" />
        </View>
      ) : null}
      <Pressable
        style={styles.copy}
        disabled={!expandableDescription || !description}
        onPress={() => setExpanded((e) => !e)}
        accessibilityRole={expandableDescription ? "button" : "text"}
      >
        <AppText variant="button" colorRole="primary" allowFontScaling maxFontSizeMultiplier={2}>
          {title}
        </AppText>
        {showDesc ? (
          <AppText variant="metadata" colorRole="secondary" allowFontScaling maxFontSizeMultiplier={2}>
            {description}
          </AppText>
        ) : expandableDescription && description ? (
          <AppText variant="caption" colorRole="secondary">
            …
          </AppText>
        ) : null}
      </Pressable>
      {value == null ? (
        <View style={styles.switchSkel} />
      ) : (
        <AppSwitch
          morph={morph}
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          accessibilityLabel={title}
        />
      )}
    </View>
  );

  return (
    <View style={{ backgroundColor: SETTINGS_SCREEN_BG[themeKey] }}>
      {row}
      {!last ? (
        <View style={styles.insetDividerRow}>
          <View style={[styles.insetDivider, { backgroundColor: divider }]} />
        </View>
      ) : null}
    </View>
  );
}

const ICON_COL = 24;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
    paddingHorizontal: scale(SPACING.iconText),
    paddingVertical: verticalScale(2),
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  iconCol: {
    width: scale(ICON_COL),
    alignItems: "center",
  },
  copy: { flex: 1, gap: verticalScale(4), paddingVertical: verticalScale(6) },
  insetDividerRow: {
    paddingLeft: scale(SPACING.iconText) + scale(ICON_COL) + moderateScale(SPACING.iconText),
    paddingRight: scale(SPACING.iconText),
  },
  insetDivider: { height: StyleSheet.hairlineWidth, width: "100%" },
  switchSkel: {
    width: 51,
    height: 31,
    borderRadius: 16,
    opacity: 0.15,
    backgroundColor: "#888",
  },
});