import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AuthFlow } from "../components/auth/AuthFlow";
import { useHideTabBar } from "../hooks/useHideTabBar";
import { useAppShell } from "../lib/AppShellContext";

/** Profil ichidagi kirish — to‘liq telefon ekrani. */
export function LoginScreen() {
  useHideTabBar();
  const navigation = useNavigation();
  const { shell } = useAppShell();
  const morph = shell === "morph";

  return (
    <View style={styles.screen}>
    <AuthFlow
      onExit={() => {
        if (navigation.canGoBack()) {
          navigation.goBack();
          return;
        }
        const parent = navigation.getParent();
        if (parent) {
          parent.navigate(morph ? ("MorphChat" as never) : ("Home" as never));
        }
      }}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: "100%",
    alignSelf: "stretch",
  },
});
