import { AppIcon } from "../../components/ui/AppIcon";
import { AppText } from "../../components/ui/AppText";
import { PressableFeedback } from "../../components/ui/PressableFeedback";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { NativeHeader } from "../../components/ui/NativeHeader";
import { NativeHeaderIconButton } from "../../components/ui/NativeBackButton";
import type { ApiNotification } from "../../api/user";
import { formatNotificationTimeAgo } from "../../lib/notification-time";
import { notificationCategoryIcon } from "../../lib/notification-category-icon";
import {
  fetchNotificationsPage,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../api/notifications";
import { useShellTheme } from "../../lib/useShellTheme";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import {
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";
import { COMPONENT_DIMENSIONS, SPACING } from "../../theme/mobile-tokens";

type Props = NativeStackScreenProps<ProfileStackParamList, "Notifications">;

function applyDeepLink(
  navigation: Props["navigation"],
  payload: Record<string, unknown> | undefined,
): void {
  const link = String(payload?.deep_link || payload?.route || "");
  if (link.includes("subscriptions")) {
    navigation.navigate("Subscriptions");
    return;
  }
  if (link.includes("morph") || link.includes("results")) {
    navigation.navigate("MorphAiSettings");
  }
}

export function NotificationsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const [items, setItems] = useState<ApiNotification[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadPage = useCallback(async (pageNum: number, append: boolean) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);
  setError(null);
    try {
      const res = await fetchNotificationsPage(pageNum);
      setItems((prev) => (append ? [...prev, ...res.results] : res.results));
      setHasMore(Boolean(res.next));
      setPage(pageNum);
    } catch {
      setError(t("notifications.listLoadError"));
      if (!append) setItems([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [t]);

  const refresh = useCallback(() => {
    void loadPage(1, false);
  }, [loadPage]);

  useEffect(() => {
    void loadPage(1, false);
  }, [loadPage]);

  const onPressItem = useCallback(
    async (item: ApiNotification) => {
      const unread = !(item.is_read ?? item.read);
      if (unread) {
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, is_read: true, read: true } : row)),
        );
        void markNotificationRead(item.id).catch(() => refresh());
      }
      applyDeepLink(navigation, item.payload);
    },
    [navigation, refresh],
  );

  const onMarkAll = useCallback(async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((row) => ({ ...row, is_read: true, read: true })));
    } catch {
      setError(t("notifications.markAllError"));
    } finally {
      setMarkingAll(false);
    }
  }, [t]);

  const listHeader = (
    <View style={styles.listHead}>
      {items.some((n) => !(n.is_read ?? n.read)) ? (
        <Pressable onPress={() => void onMarkAll()} disabled={markingAll} accessibilityRole="button">
          <AppText variant="button" colorRole="primary">
            {markingAll ? t("common.loading") : t("notifications.markAllRead")}
          </AppText>
        </Pressable>
      ) : (
        <View />
      )}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: pal.bg }]}>
      <NativeHeader
        title={t("profile.notifications")}
        onBack={() => navigation.goBack()}
        right={
          <NativeHeaderIconButton
            name="settings"
            onPress={() => navigation.navigate("NotificationPrefs")}
            accessibilityLabel={t("profile.notificationPrefs")}
            color={pal.fg}
            backgroundColor={pal.iconTile}
            iconSize="settingsHeader"
          />
        }
      />

      {loading ? (
        <View style={styles.skeletonWrap}>
          {[0, 1, 2, 3].map((k) => (
            <View
              key={k}
              style={[styles.skeletonRow, { backgroundColor: pal.iconTile, borderColor: pal.border }]}
            />
          ))}
        </View>
      ) : error && items.length === 0 ? (
        <View style={styles.errorWrap}>
          <AppText variant="body" colorRole="secondary">
            {error}
          </AppText>
          <PressableFeedback onPress={refresh} accessibilityRole="button">
            <AppText variant="button" colorRole="primary">
              {t("common.retry")}
            </AppText>
          </PressableFeedback>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={listHeader}
          onRefresh={refresh}
          refreshing={loading}
          onEndReached={() => {
            if (hasMore && !loadingMore) void loadPage(page + 1, true);
          }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color={pal.fg} style={{ marginVertical: verticalScale(12) }} />
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: pal.iconTile }]}>
                <AppIcon name="bellOff" size="feature" color={pal.fg} strokeVariant="ui" />
              </View>
              <AppText variant="sectionTitle" colorRole="primary">
                {t("profile.noNotifications")}
              </AppText>
              <AppText variant="metadata" colorRole="secondary" style={{ textAlign: "center" }}>
                {t("profile.notificationsEmptySub")}
              </AppText>
            </View>
          }
          renderItem={({ item }) => {
            const unread = !(item.is_read ?? item.read);
            const body = item.body || item.message || "";
            return (
              <PressableFeedback onPress={() => void onPressItem(item)} accessibilityRole="button">
                <View style={[styles.item, { backgroundColor: pal.card, borderColor: pal.border }]}>
                  <View style={[styles.iconWrap, { backgroundColor: pal.iconTile }]}>
                    {unread ? (
                      <View style={[styles.dot, { backgroundColor: pal.fg, borderColor: pal.card }]} />
                    ) : null}
                    <AppIcon
                      name={notificationCategoryIcon(item.type, item.payload)}
                      size="settings"
                      color={pal.fg}
                      strokeVariant="ui"
                    />
                  </View>
                  <View style={styles.textCol}>
                    <AppText variant="button" colorRole="primary" numberOfLines={2}>
                      {item.title}
                    </AppText>
                    {body ? (
                      <AppText variant="metadata" colorRole="secondary" numberOfLines={3}>
                        {body}
                      </AppText>
                    ) : null}
                  </View>
                  <AppText variant="caption" colorRole="secondary">
                    {formatNotificationTimeAgo(item.created_at, t)}
                  </AppText>
                </View>
              </PressableFeedback>
            );
          }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: {
    paddingHorizontal: scale(SPACING.screen),
    paddingBottom: verticalScale(28),
    gap: moderateScale(SPACING.compact),
  },
  listHead: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingVertical: verticalScale(SPACING.compact),
    minHeight: verticalScale(36),
  },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: moderateScale(SPACING.iconText),
    padding: moderateScale(SPACING.iconText),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  iconWrap: {
    width: scale(40),
    height: scale(40),
    borderRadius: moderateScale(12),
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: verticalScale(2),
    right: scale(2),
    width: scale(8),
    height: scale(8),
    borderRadius: moderateScale(4),
    borderWidth: 1.5,
    zIndex: 1,
  },
  textCol: { flex: 1, minWidth: 0, gap: verticalScale(4) },
  empty: {
    paddingTop: verticalScale(72),
    paddingHorizontal: moderateScale(28),
    alignItems: "center",
    gap: verticalScale(8),
  },
  emptyIcon: {
    width: scale(72),
    height: scale(72),
    borderRadius: moderateScale(24),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: verticalScale(8),
  },
  skeletonWrap: { padding: scale(SPACING.screen), gap: verticalScale(10) },
  skeletonRow: {
    height: verticalScale(72),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: StyleSheet.hairlineWidth,
    opacity: 0.45,
  },
  errorWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: verticalScale(12),
    padding: scale(SPACING.screen),
  },
});