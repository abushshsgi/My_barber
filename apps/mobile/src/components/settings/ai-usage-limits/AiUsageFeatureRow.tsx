import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppIcon } from "../../ui/AppIcon";
import { AppText } from "../../ui/AppText";
import type { AiUsageFeatureRow as Row } from "../../../lib/ai-usage-limits";
import { moderateScale, scale, verticalScale } from "../../../utils/responsive";

type Props = {
  row: Row;
  fmtCount: (n: number) => string;
  dividerColor: string;
  iconColor: string;
  isLast?: boolean;
};

export function AiUsageFeatureRow({ row, fmtCount, dividerColor, iconColor, isLast }: Props) {
  const { t } = useTranslation();

  let valueText = "—";
  if (row.unknown) {
    valueText = "—";
  } else if (row.unlimited) {
    valueText = t("chat.settings.unlimited");
  } else if (row.notIncluded) {
    valueText = t("chat.settings.remainingNotIncludedShort");
  } else if (row.remaining != null) {
    valueText = fmtCount(row.remaining);
  }

  return (
    <View>
      <View style={styles.row}>
        <AppIcon name={row.icon} size="settings" color={iconColor} strokeVariant="ui" />
        <View style={styles.copy}>
          <AppText variant="button" colorRole="primary">
            {t(row.nameKey)}
          </AppText>
          <AppText variant="metadata" colorRole="secondary" numberOfLines={2}>
            {t(row.secondaryKey)}
            {row.reserved && row.reserved > 0
              ? ` · ${t("chat.settings.reservedCount", { count: row.reserved })}`
              : ""}
          </AppText>
        </View>
        <AppText
          variant="sectionTitle"
          colorRole="primary"
          style={styles.value}
          accessibilityLabel={valueText}
        >
          {valueText}
        </AppText>
      </View>
      {!isLast ? (
        <View style={[styles.divider, { backgroundColor: dividerColor, marginLeft: scale(38) }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(12),
    minHeight: verticalScale(56),
    paddingVertical: verticalScale(8),
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: verticalScale(2),
  },
  value: {
    fontSize: moderateScale(19),
    lineHeight: moderateScale(24),
    letterSpacing: -0.3,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});