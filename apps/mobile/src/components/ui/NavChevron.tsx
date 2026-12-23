import { StyleSheet, View } from "react-native";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { useShellTheme } from "../../lib/useShellTheme";
import { scale } from "../../utils/responsive";
import { AppIcon } from "./AppIcon";

const TRAILING_COL_W = 20;

type Props = {
  color?: string;
  /** Use Morph appearance palette instead of shell theme. */
  morph?: boolean;
};

/** Standard list / settings trailing chevron — Lucide 16dp, muted, fixed column width. */
export function NavChevron({ color, morph }: Props) {
  const shell = useShellTheme();
  const { colors: morphPal } = useMorphAppearance();
  const resolved = color ?? (morph ? morphPal.muted : shell.muted);
  return (
    <View
      style={styles.wrap}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <AppIcon name="chevron" size="chevron" strokeVariant="chevron" color={resolved} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: scale(TRAILING_COL_W),
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});