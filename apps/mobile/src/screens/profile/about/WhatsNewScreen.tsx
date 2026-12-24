import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Text } from "react-native";
import { NativeStackScrollBody } from "../../../components/ui/NativeStackScrollBody";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchPlatformAbout, fetchPlatformReleaseLatest } from "../../../api/platform";
import { AboutScreenScaffold } from "../../../components/about/AboutKit";
import { AboutNativeHeader } from "../../../components/about/AboutNativeHeader";
import { readCachedAbout } from "../../../lib/releaseCache";
import { useAboutTheme } from "../../../lib/about-theme";
import type { ProfileStackParamList } from "../../../navigation/ProfileStack";
import { ReleaseNotesContent } from "./ReleaseNotesContent";

type Props = NativeStackScreenProps<ProfileStackParamList, "WhatsNew">;

type WhatsNewPayload = {
  title: string;
  body: string;
  platform_version: string;
  published_at?: string | null;
};

export function WhatsNewScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAboutTheme();
  const insets = useSafeAreaInsets();
  const locale = i18n.language?.slice(0, 2) || "uz";
  const [note, setNote] = useState<WhatsNewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const latest = await fetchPlatformReleaseLatest(locale);
      if (latest?.changelog) {
        setNote({
          title: latest.changelog.title,
          body: latest.changelog.body,
          platform_version: latest.platform_version,
          published_at: latest.published_at,
        });
        return;
      }
      const about = await fetchPlatformAbout(locale);
      if (about.whats_new) {
        setNote({
          title: about.whats_new.title,
          body: about.whats_new.body,
          platform_version: about.whats_new.platform_version,
        });
      }
    } catch {
      const cached = await readCachedAbout();
      if (cached?.whats_new) {
        setNote({
          title: cached.whats_new.title,
          body: cached.whats_new.body,
          platform_version: cached.whats_new.platform_version,
        });
        setError(t("about.offlineCached"));
      } else {
        setError(t("about.loadFailed"));
      }
    } finally {
      setLoading(false);
    }
  }, [locale, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AboutScreenScaffold>
      <AboutNativeHeader title={t("about.whatsNew")} onBack={() => navigation.goBack()} />
      <NativeStackScrollBody contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {loading ? <ActivityIndicator color={theme.fg} style={{ marginTop: 32 }} /> : null}
        {error && !note ? (
          <Text style={{ textAlign: "center", marginTop: 24, color: theme.muted }}>{error}</Text>
        ) : null}
        {note ? (
          <ReleaseNotesContent
            title={note.title}
            body={note.body}
            version={note.platform_version}
            publishedAt={note.published_at}
            locale={locale}
          />
        ) : !loading && !error ? (
          <Text style={{ textAlign: "center", marginTop: 24, color: theme.muted }}>{t("about.whatsNewEmpty")}</Text>
        ) : null}
      </NativeStackScrollBody>
    </AboutScreenScaffold>
  );
}