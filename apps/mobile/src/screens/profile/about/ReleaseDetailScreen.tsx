import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Text } from "react-native";
import { NativeStackScrollBody } from "../../../components/ui/NativeStackScrollBody";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchPlatformReleaseDetail, type PlatformReleaseDetail } from "../../../api/platform";
import { AboutScreenScaffold } from "../../../components/about/AboutKit";
import { AboutNativeHeader } from "../../../components/about/AboutNativeHeader";
import { useAboutTheme } from "../../../lib/about-theme";
import type { ProfileStackParamList } from "../../../navigation/ProfileStack";
import { ReleaseNotesContent } from "./ReleaseNotesContent";

type Props = NativeStackScreenProps<ProfileStackParamList, "ReleaseDetail">;

export function ReleaseDetailScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAboutTheme();
  const insets = useSafeAreaInsets();
  const locale = i18n.language?.slice(0, 2) || "uz";
  const [detail, setDetail] = useState<PlatformReleaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchPlatformReleaseDetail(route.params.releaseId, locale);
      setDetail(res);
    } catch {
      setError(t("about.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [locale, route.params.releaseId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const changelog = detail?.changelog;

  return (
    <AboutScreenScaffold>
      <AboutNativeHeader title={t("about.releaseDetailTitle")} onBack={() => navigation.goBack()} />
      <NativeStackScrollBody contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {loading ? <ActivityIndicator color={theme.fg} style={{ marginTop: 32 }} /> : null}
        {error ? (
          <Text style={{ textAlign: "center", marginTop: 24, color: theme.muted }}>{error}</Text>
        ) : null}
        {changelog && detail ? (
          <ReleaseNotesContent
            title={changelog.title}
            body={changelog.body}
            version={detail.platform_version}
            publishedAt={detail.published_at}
            locale={locale}
          />
        ) : null}
      </NativeStackScrollBody>
    </AboutScreenScaffold>
  );
}