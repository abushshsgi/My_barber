import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../ui/DynamicAppIcon";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { NativeBackButton } from "../ui/NativeBackButton";
import { safeBottom, safeTop } from "../../lib/safe-area";
import { typographyStyle } from "../../theme/typography";
import { fontSize, scale, verticalScale } from "../../utils/responsive";

type Props = {
  title: string;
  body: string;
  cta: string;
  backA11y: string;
  onOpenCare: () => void;
  onBack: () => void;
};

export function HairProfileGate({ title, body, cta, backA11y, onOpenCare, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const { colors: pal } = useMorphAppearance();
  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: pal.bg,
          paddingTop: safeTop(insets.top, 12),
          paddingBottom: safeBottom(insets.bottom, 24),
        },
      ]}
    >
      <NativeBackButton onPress={onBack} accessibilityLabel={backA11y} />
      <View style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: pal.fg + "10" }]}>
          <AppIcon name="leaf" size="feature" color={pal.fg} strokeVariant="ui" />
        </View>
        <Text style={[styles.title, { color: pal.fg }]}>{title}</Text>
        <Text style={[styles.body, { color: pal.muted }]}>{body}</Text>
        <Pressable style={[styles.cta, { backgroundColor: pal.fg }]} onPress={onOpenCare}>
          <Text style={[styles.ctaText, { color: pal.bg }]}>{cta}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: scale(24),
  },
  back: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(17,17,17,0.06)",
  },
  card: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: verticalScale(48),
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...typographyStyle("heading", fontSize),
    marginTop: verticalScale(20),
    letterSpacing: -0.4,
    textAlign: "center",
  },
  body: {
    ...typographyStyle("bodyMedium", fontSize),
    marginTop: verticalScale(10),
    maxWidth: 320,
    textAlign: "center",
  },
  cta: {
    marginTop: verticalScale(28),
    minHeight: 52,
    paddingHorizontal: scale(28),
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    ...typographyStyle("button", fontSize),
    letterSpacing: -0.2,
  },
});