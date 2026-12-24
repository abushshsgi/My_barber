import { Image, StyleSheet, View } from "react-native";
import { useShellTheme } from "../lib/useShellTheme";

type Props = {
  /** Wordmark ostida ko'rsatish (default true). Brand PNG allaqachon wordmark. */
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
};

/** Rasmiy wordmark, shaffof fon. Yorug‘ fonda qora, qorong‘ida oq. */
const WORDMARK = {
  onLight: require("../../assets/brand/mysaloon-wordmark-on-light.png"),
  onDark: require("../../assets/brand/mysaloon-wordmark-on-dark.png"),
} as const;

const SIZES = {
  md: { icon: 160 },
  lg: { icon: 220 },
  xl: { icon: 280 },
} as const;

/** Markazlashgan Mysaloon brand — native splash bilan bir xil. */
export function BrandLogo({ size = "lg" }: Props) {
  const pal = useShellTheme();
  if (size === "sm") {
    const displayW = 96;
    const displayH = Math.round((displayW * 89) / 359);
    const onDarkSurface = pal.status === "light";
    return (
      <Image
        source={onDarkSurface ? WORDMARK.onDark : WORDMARK.onLight}
        accessibilityLabel="Mysaloon"
        resizeMode="contain"
        style={{ width: displayW, height: displayH }}
      />
    );
  }
  const s = SIZES[size];
  return (
    <View style={styles.wrap}>
      <Image
        source={require("../../assets/brand/mysaloon-logo.png")}
        style={{ width: s.icon, height: s.icon }}
        resizeMode="contain"
        accessibilityLabel="Mysaloon"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center" },
});
