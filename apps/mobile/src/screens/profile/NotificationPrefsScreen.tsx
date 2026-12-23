import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeHeader } from "../../components/ui/NativeHeader";
import { SettingsSwitchRow } from "../../components/settings/SettingsSwitchRow";
import { AppText } from "../../components/ui/AppText";
import { PressableFeedback } from "../../components/ui/PressableFeedback";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import {
  loadNotificationPreferences,
  setAiLimitNotify,
  setAiTryonReady,
  setPushEnabled,
} from "../../lib/notification-preferences";
import { readOsPushPermission, type OsPushPermission } from "../../lib/user-push";
import {
  SETTINGS_GROUP_BORDER,
  SETTINGS_SCREEN_BG,
} from "../../theme/settings-premium";
import { COMPONENT_DIMENSIONS, SPACING } from "../../theme/mobile-tokens";
import { useShellTheme } from "../../lib/useShellTheme";
import { scale, verticalScale, moderateScale } from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "NotificationPrefs">;

export function NotificationPrefsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const pal = useShellTheme();
  const themeKey = pal.status;

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pushEnabled, setPushEnabledState] = useState<boolean | null>(null);
  const [aiLimitNotify, setAiLimitNotifyState] = useState<boolean | null>(null);
  const [aiTryonReady, setAiTryonReadyState] = useState<boolean | null>(null);
  const [tryonSupported, setTryonSupported] = useState(false);
  const [osPermission, setOsPermission] = useState<OsPushPermission>("undetermined");
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [prefs, permission] = await Promise.all([
      loadNotificationPreferences(),
      readOsPushPermission(),
    ]);
    setPushEnabledState(prefs.pushEnabled);
    setAiLimitNotifyState(prefs.aiLimitNotify);
    setAiTryonReadyState(prefs.aiTryonReady);
    setTryonSupported(Boolean(prefs.categories?.ai_tryon_ready?.supported));
    setOsPermission(permission);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        await refresh();
        if (!cancelled) setError(null);
      } catch {
        if (!cancelled) setError(t("notifications.prefsLoadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh, t]);

  const effectivePushOn =
    osPermission === "granted" && pushEnabled === true
      ? true
      : osPermission === "granted" && pushEnabled === false
        ? false
        : pushEnabled === true && osPermission !== "granted"
          ? false
          : pushEnabled;

  const onTogglePush = useCallback(
    async (next: boolean) => {
      setBusy(true);
      setError(null);
      try {
        const prevPush = pushEnabled;
        const prevPerm = osPermission;
        setPushEnabledState(next);
        const result = await setPushEnabled(next);
        setOsPermission(result.permission);
        if (next && result.permission !== "granted") {
          setPushEnabledState(false);
        }
        if (!result.registered && next && result.permission === "granted") {
          setError(t("notifications.pushRegisterError"));
        }
        void prevPush;
        void prevPerm;
      } catch {
        setError(t("notifications.prefsSaveError"));
        await refresh();
      } finally {
        setBusy(false);
      }
    },
    [osPermission, pushEnabled, refresh, t],
  );

  const onToggleLimit = useCallback(
    async (next: boolean) => {
      setBusy(true);
      setError(null);
      try {
        setAiLimitNotifyState(next);
        await setAiLimitNotify(next);
      } catch {
        setError(t("notifications.prefsSaveError"));
        await refresh();
      } finally {
        setBusy(false);
      }
    },
    [refresh, t],
  );

  const border = SETTINGS_GROUP_BORDER[themeKey];

  return (
    <View style={[styles.root, { backgroundColor: SETTINGS_SCREEN_BG[themeKey] }]}>
      <NativeHeader title={t("profile.notificationPrefs")} onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: scale(SPACING.screen),
          paddingBottom: insets.bottom + verticalScale(28),
          gap: verticalScale(SPACING.iconText),
        }}
      >
        {error ? (
          <AppText variant="metadata" colorRole="secondary">
            {error}
          </AppText>
        ) : null}

        <AppText variant="metadata" colorRole="secondary">
          {t("notifications.prefsLead")}
        </AppText>

        {osPermission === "denied" ? (
          <View style={[styles.banner, { borderColor: border }]}>
            <AppText variant="body" colorRole="primary">
              {t("notifications.osDeniedTitle")}
            </AppText>
            <AppText variant="metadata" colorRole="secondary">
              {t("notifications.osDeniedBody")}
            </AppText>
            <PressableFeedback onPress={() => void Linking.openSettings()} accessibilityRole="button">
              <AppText variant="button" colorRole="primary">
                {t("notifications.openSystemSettings")}
              </AppText>
            </PressableFeedback>
          </View>
        ) : null}

        <View style={[styles.group, { borderColor: border }]}>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={pal.fg} />
            </View>
          ) : (
            <>
              <SettingsSwitchRow
                icon="notifications"
                title={t("notifications.pushMaster")}
                description={t("notifications.pushMasterHint")}
                expandableDescription
                value={effectivePushOn ?? null}
                onValueChange={(v) => void onTogglePush(v)}
                disabled={busy || osPermission === "denied"}
              />
              {tryonSupported ? (
                <SettingsSwitchRow
                  icon="scan"
                  title={t("notifications.aiTryon")}
                  description={t("notifications.aiTryonHint")}
                  expandableDescription
                  value={aiTryonReady}
                  onValueChange={(v) => {
                    setBusy(true);
                    setAiTryonReadyState(v);
                    void setAiTryonReady(v)
                      .catch(() => setError(t("notifications.prefsSaveError")))
                      .finally(() => {
                        setBusy(false);
                        void refresh();
                      });
                  }}
                  disabled={busy}
                />
              ) : null}
              <SettingsSwitchRow
                icon="usageChart"
                title={t("notifications.aiLimit")}
                description={t("notifications.aiLimitHint")}
                expandableDescription
                value={aiLimitNotify}
                onValueChange={(v) => void onToggleLimit(v)}
                disabled={busy}
                last
              />
            </>
          )}
        </View>

        <AppText variant="caption" colorRole="secondary">
          {t("notifications.unsupportedNote")}
        </AppText>

        {loading ? null : (
          <Pressable
            onPress={() => void refresh()}
            accessibilityRole="button"
            style={styles.refreshTap}
          >
            <AppText variant="caption" colorRole="secondary">
              {t("notifications.refreshStatus")}
            </AppText>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  group: {
    borderWidth: 1,
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    overflow: "hidden",
    paddingVertical: verticalScale(SPACING.micro),
    minHeight: verticalScale(96),
  },
  loadingRow: {
    minHeight: verticalScale(96),
    alignItems: "center",
    justifyContent: "center",
  },
  banner: {
    borderWidth: 1,
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    padding: scale(SPACING.iconText),
    gap: verticalScale(8),
  },
  refreshTap: { alignSelf: "flex-start" },
});