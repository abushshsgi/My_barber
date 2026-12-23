import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../ui/DynamicAppIcon";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useShellTheme } from "../../lib/useShellTheme";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = {
  locationLabel?: string;
  onPressLocation?: () => void;
  onPressMap?: () => void;
};

/** Logo + joylashuv pill + xarita — rasmdagi header. */
export function HomeHeader({
  locationLabel = "O'zbekiston",
  onPressLocation,
  onPressMap,
}: Props) {
  const pal = useShellTheme();
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <Text style={[styles.logo, { color: pal.fg }]} accessibilityRole="header">
          Mysaloon
          <Text style={[styles.dot, { color: pal.fg }]}>.</Text>
        </Text>
        <Pressable
          onPress={onPressLocation}
          style={[styles.locationPill, { backgroundColor: pal.card }]}
          accessibilityRole="button"
          accessibilityLabel="Hudud"
        >
          <AppIcon name="mapPin" size="inline" color={pal.muted} strokeVariant="ui" />
          <Text style={[styles.locationText, { color: pal.fg }]} numberOfLines={1}>
            {locationLabel}
          </Text>
        </Pressable>
      </View>
      <Pressable
        onPress={onPressMap}
        hitSlop={8}
        style={styles.mapBtn}
        accessibilityRole="button"
        accessibilityLabel="Xarita"
      >
        <AppIcon name="map" size="settings" color={pal.fg} strokeVariant="ui" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: scale(16),
    gap: moderateScale(12),
  },
  left: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
    minWidth: 0,
  },
  logo: {
    fontSize: fontSize(17),
    color: "#111111",
    letterSpacing: -0.3,
  },
  dot: {
    color: "#111111",
  },
  locationPill: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(4),
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: scale(9),
    paddingVertical: verticalScale(6),
    maxWidth: "58%",
  },
  locationText: {
    fontSize: fontSize(11),
    fontWeight: "600",
    color: "#111111",
  },
  mapBtn: {
    width: scale(34),
    height: scale(34),
    alignItems: "center",
    justifyContent: "center",
  },
});
