import { StyleSheet, View } from "react-native";
import { moderateScale, scale, verticalScale } from "../../../utils/responsive";

type Props = {
  trackColor: string;
  screenBg: string;
};

export function AiUsageLimitsSkeleton({ trackColor, screenBg }: Props) {
  return (
    <View style={styles.root}>
      <View style={[styles.arc, { backgroundColor: trackColor }]} />
      <View style={[styles.pill, { backgroundColor: trackColor }]} />
      {[0, 1].map((k) => (
        <View key={k} style={[styles.row, { backgroundColor: screenBg }]}>
          <View style={[styles.icon, { backgroundColor: trackColor }]} />
          <View style={styles.rowCopy}>
            <View style={[styles.line, { backgroundColor: trackColor, width: "55%" }]} />
            <View style={[styles.line, { backgroundColor: trackColor, width: "40%" }]} />
          </View>
          <View style={[styles.value, { backgroundColor: trackColor }]} />
        </View>
      ))}
      <View style={[styles.float, { backgroundColor: trackColor }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: verticalScale(14),
    paddingTop: verticalScale(8),
  },
  arc: {
    alignSelf: "center",
    width: scale(280),
    height: verticalScale(140),
    borderRadius: moderateScale(140),
    opacity: 0.35,
  },
  pill: {
    alignSelf: "center",
    width: scale(120),
    height: verticalScale(28),
    borderRadius: moderateScale(999),
    opacity: 0.35,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(12),
    minHeight: verticalScale(56),
  },
  icon: {
    width: scale(22),
    height: scale(22),
    borderRadius: moderateScale(6),
    opacity: 0.35,
  },
  rowCopy: {
    flex: 1,
    gap: verticalScale(6),
  },
  line: {
    height: verticalScale(10),
    borderRadius: moderateScale(4),
    opacity: 0.35,
  },
  value: {
    width: scale(48),
    height: verticalScale(22),
    borderRadius: moderateScale(4),
    opacity: 0.35,
  },
  float: {
    height: verticalScale(88),
    borderRadius: moderateScale(20),
    opacity: 0.35,
  },
});