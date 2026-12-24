import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchPlatformReleases, type PlatformReleasesPage, type PlatformReleaseSummary } from "../../../api/platform";
import { AboutScreenScaffold } from "../../../components/about/AboutKit";
import { nativeStackScrollBodyStyle } from "../../../components/ui/NativeStackScrollBody";
import { AboutNativeHeader } from "../../../components/about/AboutNativeHeader";
import { aboutFontFamily, useAboutTheme, type AboutTheme } from "../../../lib/about-theme";
import { mobileReleaseComponent, readInstalledAppMeta } from "../../../lib/installed-app-meta";
import { readCachedReleases, writeCachedReleases } from "../../../lib/releaseCache";
import type { ProfileStackParamList } from "../../../navigation/ProfileStack";
import { moderateScale, scale, verticalScale } from "../../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "ReleaseHistory">;

export function ReleaseHistoryScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAboutTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const locale = i18n.language?.slice(0, 2) || "uz";
  const meta = readInstalledAppMeta();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PlatformReleasesPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (nextPage: number, append: boolean) => {
      setError(null);
      try {
        const res = await fetchPlatformReleases({
          page: nextPage,
          locale,
          component: mobileReleaseComponent(),
          channel: meta.releaseChannel,
        });
        setData((prev) =>
          append && prev
            ? {
                ...res,
                results: [...prev.results, ...res.results],
              }
            : res,
        );
        void writeCachedReleases(res);
        setPage(nextPage);
      } catch {
        if (!append) {
          const cached = await readCachedReleases();
          if (cached) {
            setData(cached);
            setError(t("about.offlineCached"));
          } else {
            setError(t("about.loadFailed"));
          }
        } else {
          setError(t("about.loadFailed"));
        }
      }
    },
    [locale, meta.releaseChannel, t],
  );

  useEffect(() => {
    void loadPage(1, false).finally(() => setLoading(false));
  }, [loadPage]);

  const onRefresh = () => {
    setRefreshing(true);
    void loadPage(1, false).finally(() => setRefreshing(false));
  };

  const onEnd = () => {
    if (!data || loadingMore) return;
    const loaded = data.results.length;
    if (loaded >= data.count) return;
    setLoadingMore(true);
    void loadPage(page + 1, true).finally(() => setLoadingMore(false));
  };

  const renderItem = ({ item }: { item: PlatformReleaseSummary }) => {
    const subtitle = item.changelog?.body?.split("\n")[0]?.slice(0, 120) ?? "";
    const date = item.published_at
      ? new Date(item.published_at).toLocaleDateString(locale)
      : "";
    return (
      <Pressable
        style={({ pressed }) => [styles.item, pressed && { opacity: 0.75 }]}
        onPress={() => navigation.navigate("ReleaseDetail", { releaseId: item.id })}
      >
        <Text style={styles.itemVersion}>v{item.platform_version}</Text>
        <Text style={styles.itemTitle}>{item.changelog?.title ?? t("about.releaseUntitled")}</Text>
        {subtitle ? <Text style={styles.itemSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
        {date ? <Text style={styles.itemDate}>{date}</Text> : null}
      </Pressable>
    );
  };

  return (
    <AboutScreenScaffold>
      <AboutNativeHeader title={t("about.releaseHistory")} onBack={() => navigation.goBack()} />
      {loading ? (
        <ActivityIndicator color={theme.fg} style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          style={nativeStackScrollBodyStyle}
          data={data?.results ?? []}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: scale(20), paddingBottom: insets.bottom + 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={onEnd}
          onEndReachedThreshold={0.35}
          ListEmptyComponent={
            <Text style={styles.empty}>{error ?? t("about.releasesEmpty")}</Text>
          }
          ListFooterComponent={
            loadingMore ? <ActivityIndicator color={theme.fg} style={{ marginVertical: 16 }} /> : null
          }
        />
      )}
    </AboutScreenScaffold>
  );
}

function createStyles(theme: AboutTheme) {
  return StyleSheet.create({
    item: {
      paddingVertical: verticalScale(16),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.divider,
    },
    itemVersion: {
      fontSize: moderateScale(13),
      color: theme.muted,
      fontFamily: aboutFontFamily,
    },
    itemTitle: {
      marginTop: verticalScale(4),
      fontSize: moderateScale(17),
      fontWeight: "600",
      color: theme.fg,
      fontFamily: aboutFontFamily,
    },
    itemSubtitle: {
      marginTop: verticalScale(6),
      fontSize: moderateScale(15),
      color: theme.muted,
      lineHeight: moderateScale(22),
      fontFamily: aboutFontFamily,
    },
    itemDate: {
      marginTop: verticalScale(8),
      fontSize: moderateScale(13),
      color: theme.muted,
      fontFamily: aboutFontFamily,
    },
    empty: {
      textAlign: "center",
      marginTop: verticalScale(32),
      color: theme.muted,
      fontFamily: aboutFontFamily,
    },
  });
}