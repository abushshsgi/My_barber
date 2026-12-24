import { AppIcon } from "../../components/ui/AppIcon";
import { typographyStyle } from "../../theme/typography";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useMemo } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HeaderPill } from "../../components/ui/NativeHeader";
import { SettingsGroup, SettingsRow } from "../../components/ui/SettingsKit";
import { useProfileDashboard } from "../../hooks/useProfileDashboard";
import { TAB_DOCK_CLEARANCE } from "../../hooks/useHideTabBar";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/AuthContext";
import { planLabel } from "../../api/dashboard";
import { resolveMediaUrl } from "../../api/media";
import { formatSom } from "../../api/user";
import { AvatarEditPencil } from "../../components/profile/AvatarEditPencil";
import { UserAvatar } from "../../components/profile/UserAvatar";
import { useAvatarPhoto } from "../../hooks/useAvatarPhoto";
import { useAppShell } from "../../lib/AppShellContext";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import { MorphProfileScreen } from "./MorphProfileScreen";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "ProfileHome">;

const QUICK = [
  { key: "Orders", labelKey: "profile.orders", icon: "calendar" as const },
  { key: "Notifications", labelKey: "profile.notifications", icon: "bell" as const },
  { key: "Addresses", labelKey: "profile.addresses", icon: "mapPin" as const },
  { key: "Settings", labelKey: "profile.settings", icon: "settings" as const },
] as const;

export function ProfileHomeScreen(props: Props) {
  const { shell } = useAppShell();
  if (shell === "morph") {
    return <MorphProfileScreen {...props} />;
  }
  return <MysaloonProfileHome {...props} />;
}

function MysaloonProfileHome({ navigation }: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const styles = useMemo(
    () => createProfileStyles(pal),
    [pal.bg, pal.fg, pal.muted, pal.card, pal.border],
  );
  const insets = useSafeAreaInsets();
  const { dashboard, unreadCount, loading, refresh } = useProfileDashboard();
  const { signOut, user: authUser } = useAuth();
  const avatarPhoto = useAvatarPhoto(() => void refresh());
  const { setShell, rememberTab } = useAppShell();
  const user = dashboard?.user ?? authUser;
  const avatarPath = authUser ? authUser.avatar : user?.avatar;
  const display =
    user?.full_name?.trim() ||
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    t("profile.guestName");
  const verified = dashboard?.verified ?? Boolean(user?.phone || user?.email_verified);
  const sub = dashboard?.subscription;
  const wallet = dashboard?.wallet;
  const upcoming = dashboard?.mysaloon.upcoming_bookings ?? 0;
  const history = dashboard?.mysaloon.history_bookings ?? 0;
  const favorites = dashboard?.mysaloon.favorites ?? 0;
  const plan = planLabel(sub);

  return (
    <View style={[styles.root, { backgroundColor: pal.bg }]}>
      <StatusBar style={pal.status} />
      <View style={{ height: insets.top, backgroundColor: pal.bg }} />
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
        keyboardShouldPersistTaps="handled"
        bounces={true}
        overScrollMode="never"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: TAB_DOCK_CLEARANCE + Math.max(insets.bottom, 16) + 60 },
        ]}
        refreshControl={
          <RefreshControl refreshing={loading && !!dashboard} onRefresh={refresh} />
        }
      >
        <View style={styles.topRow}>
          <HeaderPill
            label={t("profile.bonusSoon")}
            icon={<AppIcon name="star" size="inline" color={pal.fg} />}
          />
          <HeaderPill
            label={sub?.has_active ? plan : t("profile.subscription")}
            dark
            icon={<AppIcon name="diamond" size="inline" color="#FFF" />}
            onPress={() => navigation.navigate("Subscriptions")}
          />
        </View>

        <View style={styles.hero}>
          <View style={styles.avatarWrap}>
            <UserAvatar
              name={display}
              uri={resolveMediaUrl(avatarPath, { width: scale(240) })}
              size={scale(88)}
              busy={avatarPhoto.busy || (loading && !dashboard)}
              onPress={avatarPhoto.openMenu}
            />
            <Pressable
              onPress={avatarPhoto.openMenu}
              disabled={avatarPhoto.busy}
              accessibilityRole="button"
              accessibilityLabel={t("profile.avatarPick", { defaultValue: "Profil rasmi" })}
              hitSlop={8}
              style={[styles.editBadge, { borderColor: pal.bg, backgroundColor: pal.card }]}
            >
              <AvatarEditPencil color={pal.fg} size={14} />
            </Pressable>
          </View>
          <Pressable
            style={styles.nameRow}
            onPress={() => navigation.navigate("Settings")}
          >
            <Text style={styles.name}>{display}</Text>
            {verified ? (
              <AppIcon name="verified" size="buttonSecondary" color="#007AFF" />
            ) : null}
            <AppIcon name="chevron" size="chevron" strokeVariant="chevron" color={pal.muted} />
          </Pressable>
          <View style={styles.audiencePill}>
            <Text style={styles.audienceText}>
              {sub?.has_active ? `${plan} · ${t("nav.mysaloon")}` : t("nav.mysaloon")}
            </Text>
          </View>
          <Text style={styles.stats}>
            {t("profile.statsLine", { bookings: upcoming + history, favorites })}
          </Text>
        </View>

        <View style={styles.quickRow}>
          {QUICK.map((item) => (
            <Pressable
              key={item.key}
              style={styles.quickItem}
              onPress={() => {
                if (item.key === "Orders") navigation.navigate("Orders");
                else if (item.key === "Settings") navigation.navigate("Settings");
                else if (item.key === "Addresses") navigation.navigate("Settings");
                else if (item.key === "Notifications") navigation.navigate("Notifications");
              }}
            >
              <View style={styles.quickIcon}>
                <AppIcon name={item.icon} size="settingsRow" color={pal.fg} />
              </View>
              <Text style={styles.quickLabel}>{t(item.labelKey)}</Text>
            </Pressable>
          ))}
        </View>

        <SettingsGroup dark>
          <SettingsRow
            title={t("profile.wallet")}
            subtitle={formatSom(wallet?.balance ?? 0)}
            icon="wallet"
            iconInTile
            iconDark
            darkText
            onPress={() => {
              setShell("mysaloon");
              rememberTab("mysaloon", "Profile");
              try {
                navigation.navigate("WalletGate");
              } catch {
                navigation.navigate("WalletHome");
              }
            }}
            last
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            title={t("profile.activity")}
            subtitle={t("profile.activitySub")}
            icon="calendar"
            onPress={() => navigation.navigate("Orders")}
          />
          <SettingsRow
            title={t("profile.promos")}
            subtitle={t("profile.soon")}
            icon="tag"
            last
          />
        </SettingsGroup>

        <SettingsGroup dark>
          <SettingsRow
            title={t("profile.bonusProgram")}
            subtitle={t("profile.soon")}
            icon="sparkles"
            iconInTile
            iconDark
            darkText
            onPress={() => undefined}
            last
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            title={t("profile.privacy")}
            icon="shield"
            onPress={() => navigation.navigate("PrivacyPolicy")}
          />
          <SettingsRow
            title={t("profile.terms")}
            icon="document"
            onPress={() => navigation.navigate("Terms")}
          />
          <SettingsRow
            title={t("profile.notifications")}
            icon="bell"
            badge={unreadCount}
            onPress={() => navigation.navigate("Notifications")}
            last
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            title={t("profile.about")}
            icon="info"
            onPress={() => navigation.navigate("AboutApp")}
            last
          />
        </SettingsGroup>

        <Pressable style={styles.logout} onPress={() => void signOut()}>
          <AppIcon name="logout" size="button" color={pal.fg} />
          <Text style={styles.logoutText}>{t("profile.logout")}</Text>
        </Pressable>

        <Text style={styles.guestHint}>
          {t("profile.guestHint")}
        </Text>
      </ScrollView>
      {avatarPhoto.picker}
    </View>
  );
}

function createProfileStyles(pal: ShellTheme) {
  const subheading = typographyStyle("subheading", fontSize);
  const secondary = typographyStyle("secondary", fontSize);
  const caption = typographyStyle("caption", fontSize);
  const bodyMedium = typographyStyle("bodyMedium", fontSize);

  return StyleSheet.create({
  root: { flex: 1, backgroundColor: pal.bg },
  content: { paddingHorizontal: scale(16), paddingBottom: TAB_DOCK_CLEARANCE + 28, gap: moderateScale(4) },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: verticalScale(18),
  },
  hero: { alignItems: "center", marginBottom: verticalScale(22) },
  avatarWrap: {
    width: scale(88),
    height: scale(88),
    marginBottom: verticalScale(12),
    position: "relative",
  },
  editBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    zIndex: 2,
    width: scale(28),
    height: scale(28),
    borderRadius: scale(14),
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: scale(88),
    height: scale(88),
    borderRadius: moderateScale(44),
    backgroundColor: pal.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: verticalScale(12),
  },
  avatarText: { ...subheading, color: pal.fg },
  nameRow: { flexDirection: "row", alignItems: "center", gap: moderateScale(6) },
  name: { ...subheading, color: pal.fg, letterSpacing: -0.3 },
  audiencePill: {
    marginTop: verticalScale(8),
    backgroundColor: pal.card,
    borderRadius: 999,
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(4),
  },
  audienceText: { ...caption, fontFamily: typographyStyle("sectionLabel", fontSize).fontFamily, color: pal.fg },
  stats: { marginTop: verticalScale(8), ...secondary, color: pal.muted },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: verticalScale(18),
    paddingHorizontal: scale(4),
  },
  quickItem: { alignItems: "center", width: "23%", gap: moderateScale(8) },
  quickIcon: {
    width: scale(58),
    height: scale(58),
    borderRadius: moderateScale(29),
    backgroundColor: pal.card,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: { ...caption, fontFamily: typographyStyle("sectionLabel", fontSize).fontFamily, color: pal.fg, textAlign: "center" },
  logout: {
    marginTop: verticalScale(8),
    borderWidth: 1,
    borderColor: pal.border,
    borderRadius: moderateScale(14),
    minHeight: verticalScale(52),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(8),
    backgroundColor: pal.bg,
  },
  logoutText: { ...bodyMedium, color: pal.fg },
  guestHint: {
    marginTop: verticalScale(12),
    textAlign: "center",
    ...caption,
    color: pal.muted,
  },
  });
}
