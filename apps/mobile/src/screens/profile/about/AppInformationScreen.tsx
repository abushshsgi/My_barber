import * as Clipboard from "expo-clipboard";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Alert, StyleSheet, Text } from "react-native";
import { NativeStackScrollBody } from "../../../components/ui/NativeStackScrollBody";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AboutBlock,
  AboutInfoRow,
  AboutPrimaryButton,
  AboutScreenScaffold,
} from "../../../components/about/AboutKit";
import { AboutNativeHeader } from "../../../components/about/AboutNativeHeader";
import { aboutFontFamily, useAboutTheme, type AboutTheme } from "../../../lib/about-theme";
import { readInstalledAppMeta } from "../../../lib/installed-app-meta";
import type { ProfileStackParamList } from "../../../navigation/ProfileStack";
import { moderateScale, verticalScale } from "../../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "AppInformation">;

export function AppInformationScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const meta = useMemo(() => readInstalledAppMeta(), []);

  const copyDiagnostics = async () => {
    const text = [
      `${meta.appName} ${meta.version} (${meta.build})`,
      meta.osLabel,
      meta.packageId,
      `channel: ${meta.releaseChannel}`,
    ].join("\n");
    await Clipboard.setStringAsync(text);
    Alert.alert(t("about.copiedTitle"), t("about.copiedBody"));
  };

  return (
    <AboutScreenScaffold>
      <AboutNativeHeader title={t("about.appInformation")} onBack={() => navigation.goBack()} />
      <NativeStackScrollBody contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <AboutBlock>
          <AboutInfoRow label={t("about.fieldAppName")} value={meta.appName} />
          <AboutInfoRow label={t("about.fieldVersion")} value={meta.version} />
          <AboutInfoRow label={t("about.fieldBuild")} value={meta.build} />
          <AboutInfoRow label={t("about.fieldOs")} value={meta.osLabel} />
          <AboutInfoRow label={t("about.fieldChannel")} value={meta.releaseChannel} />
          <AboutInfoRow label={t("about.fieldPackage")} value={meta.packageId} last />
        </AboutBlock>
        {meta.isDevPreview ? (
          <Text style={styles.devHint}>{t("about.devPreviewHint")}</Text>
        ) : null}
        <AboutPrimaryButton label={t("about.copyDiagnostics")} onPress={() => void copyDiagnostics()} />
      </NativeStackScrollBody>
    </AboutScreenScaffold>
  );
}

function createStyles(theme: AboutTheme) {
  return StyleSheet.create({
    devHint: {
      marginHorizontal: 22,
      marginTop: verticalScale(16),
      fontSize: moderateScale(13),
      color: theme.muted,
      fontFamily: aboutFontFamily,
    },
  });
}