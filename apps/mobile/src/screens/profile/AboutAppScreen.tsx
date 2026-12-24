import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Platform } from "react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Linking, StyleSheet, Text, View } from "react-native";
import { NativeStackScrollBody } from "../../components/ui/NativeStackScrollBody";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchMobileUpdateCheck, fetchPlatformAbout, type MobileUpdateCheck } from "../../api/platform";
import {
  AboutPrimaryButton,
  AboutRow,
  AboutScreenScaffold,
  AboutSectionLabel,
} from "../../components/about/AboutKit";
import { AboutNativeHeader } from "../../components/about/AboutNativeHeader";
import { UpToDateSheet } from "../../components/about/UpToDateSheet";
import { MobileUpdateSheet } from "../../components/update/MobileUpdateSheet";
import { useAboutTheme, type AboutTheme } from "../../lib/about-theme";
import { typographyStyle } from "../../theme/typography";
import { readInstalledAppMeta } from "../../lib/installed-app-meta";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import { moderateScale, scale, verticalScale } from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "AboutApp">;

export function AboutAppScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const meta = useMemo(() => readInstalledAppMeta(), []);
  const locale = i18n.language?.slice(0, 2) || "uz";
  const platformKey = Platform.OS === "ios" ? "ios" : "android";

  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [update, setUpdate] = useState<MobileUpdateCheck | null>(null);
  const [updateSheet, setUpdateSheet] = useState(false);
  const [upToDateSheet, setUpToDateSheet] = useState(false);
  const checkLock = useRef(false);
  const [links, setLinks] = useState<Record<string, string>>({});

  useEffect(() => {
    void fetchPlatformAbout(locale)
      .then((about) => setLinks(about.links ?? {}))
      .catch(() => {});
  }, [locale]);

  const runCheck = useCallback(async () => {
    if (checkLock.current || checking) return;
    checkLock.current = true;
    setChecking(true);
    setCheckError(null);
    try {
      const res = await fetchMobileUpdateCheck({
        platform: platformKey === "ios" ? "ios" : "android",
        version: meta.version,
        build: meta.buildNumber ?? undefined,
        locale,
        channel: meta.releaseChannel,
      });
      setUpdate(res);
      if (res.decision === "up_to_date" || (!res.update_available && !res.update_required)) {
        setUpToDateSheet(true);
      } else if (res.decision === "optional_update" || res.decision === "required_update" || res.update_required) {
        setUpdateSheet(true);
      } else if (res.decision === "unavailable") {
        setCheckError(t("about.checkUnavailable"));
      }
    } catch {
      setCheckError(t("about.checkFailed"));
    } finally {
      setChecking(false);
      checkLock.current = false;
    }
  }, [checking, locale, meta.buildNumber, meta.releaseChannel, meta.version, platformKey, t]);

  const iconSource = require("../../../assets/icon.png");

  return (
    <AboutScreenScaffold>
      <AboutNativeHeader title={t("about.title")} onBack={() => navigation.goBack()} />
      <NativeStackScrollBody
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + verticalScale(28) }]}
      >
        <View style={styles.hero}>
          <Image
            source={iconSource}
            style={styles.appIcon}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
            accessibilityLabel={meta.appName}
          />
          <Text style={styles.appName}>{meta.appName}</Text>
          <Text style={styles.versionLine}>
            {t("about.versionLine", { version: meta.version, build: meta.build })}
          </Text>
        </View>

        <AboutPrimaryButton
          label={t("about.checkUpdates")}
          loading={checking}
          disabled={checking}
          onPress={() => void runCheck()}
        />
        {checkError ? <Text style={styles.banner}>{checkError}</Text> : null}

        <AboutSectionLabel>{t("about.sectionApplication")}</AboutSectionLabel>
        <View style={styles.rows}>
          <AboutRow
            title={t("about.whatsNew")}
            icon="sparkles"
            onPress={() => navigation.navigate("WhatsNew")}
          />
          <AboutRow
            title={t("about.releaseHistory")}
            icon="history"
            onPress={() => navigation.navigate("ReleaseHistory")}
          />
          <AboutRow
            title={t("about.appInformation")}
            icon="info"
            onPress={() => navigation.navigate("AppInformation")}
            last
          />
        </View>

        <AboutSectionLabel>{t("about.sectionSupportLegal")}</AboutSectionLabel>
        <View style={styles.rows}>
          <AboutRow
            title={t("about.privacyPolicy")}
            icon="shield"
            onPress={() => navigation.navigate("PrivacyPolicy")}
          />
          <AboutRow
            title={t("about.termsOfService")}
            icon="document"
            onPress={() => navigation.navigate("Terms")}
          />
          <AboutRow
            title={t("about.helpCenter")}
            icon="headphones"
            onPress={() => navigation.navigate("HelpCenter")}
          />
          <AboutRow
            title={t("about.website")}
            icon="globe"
            onPress={() => void Linking.openURL(links.website ?? "https://mysaloon.uz")}
            last
          />
        </View>

        <Text style={styles.copyright}>{links.copyright ?? t("about.copyright")}</Text>
        {__DEV__ ? (
          <Text
            style={styles.devLink}
            onPress={() => navigation.navigate("DesignSystemPreview")}
          >
            Design system (dev)
          </Text>
        ) : null}
      </NativeStackScrollBody>

      <MobileUpdateSheet visible={updateSheet} update={update} onDismiss={() => setUpdateSheet(false)} />
      <UpToDateSheet
        visible={upToDateSheet}
        version={meta.version}
        onDismiss={() => setUpToDateSheet(false)}
      />
    </AboutScreenScaffold>
  );
}

function createStyles(theme: AboutTheme) {
  const heading = typographyStyle("heading");
  const secondary = typographyStyle("secondary");
  const caption = typographyStyle("caption");

  return StyleSheet.create({
    content: {
      paddingTop: verticalScale(8),
    },
    hero: {
      alignItems: "center",
      paddingHorizontal: scale(22),
      marginTop: verticalScale(12),
      gap: verticalScale(6),
    },
    appIcon: {
      width: scale(80),
      height: scale(80),
      borderRadius: scale(21),
    },
    appName: {
      ...heading,
      marginTop: verticalScale(12),
      color: theme.fg,
    },
    versionLine: {
      ...secondary,
      color: theme.muted,
    },
    banner: {
      ...secondary,
      marginTop: verticalScale(12),
      marginHorizontal: scale(22),
      color: theme.muted,
      textAlign: "center",
    },
    rows: {
      marginHorizontal: scale(20),
    },
    copyright: {
      ...caption,
      marginTop: verticalScale(28),
      textAlign: "center",
      color: theme.muted,
    },
    devLink: {
      ...caption,
      marginTop: verticalScale(16),
      textAlign: "center",
      color: theme.muted,
      textDecorationLine: "underline",
    },
  });
}