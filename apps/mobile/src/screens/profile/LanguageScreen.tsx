import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StyleSheet, View } from "react-native";
import { NativeStackScrollBody } from "../../components/ui/NativeStackScrollBody";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { LanguageSettingsPanel } from "../../components/profile/LanguageSettingsPanel";
import { SettingsNavigationHeader } from "../../components/ui/SettingsNavigationHeader";
import { setAppLanguage, type AppLang } from "../../i18n/config";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import { SETTINGS_SCREEN_BG } from "../../theme/settings-premium";
import { SPACING } from "../../theme/mobile-tokens";
import { scale, verticalScale } from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "Language">;

export function LanguageScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const morph = useMorphAppearance();
  const insets = useSafeAreaInsets();
  const settingsBg = SETTINGS_SCREEN_BG[morph.colors.theme];
  const lang = (i18n.resolvedLanguage || i18n.language || "uz").slice(0, 2) as AppLang;

  const chooseLanguage = (next: AppLang) => {
    if (next === lang) return;
    void setAppLanguage(next);
  };

  return (
    <View style={[styles.root, { backgroundColor: settingsBg }]}>
      <SettingsNavigationHeader
        title={t("profile.language")}
        onBack={() => navigation.goBack()}
        backAccessibilityLabel={t("common.back")}
      />
      <NativeStackScrollBody
        contentContainerStyle={[
          styles.content,
          { paddingBottom: verticalScale(32) + insets.bottom },
        ]}
      >
        <LanguageSettingsPanel selected={lang} onSelect={chooseLanguage} />
      </NativeStackScrollBody>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: scale(SPACING.screen),
    paddingTop: verticalScale(32),
    paddingBottom: verticalScale(32),
  },
});