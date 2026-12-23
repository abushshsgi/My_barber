import { AppIcon } from "../../components/ui/AppIcon";
import { AppText } from "../../components/ui/AppText";
import { NavChevron } from "../../components/ui/NavChevron";
import { PressableFeedback } from "../../components/ui/PressableFeedback";
import { SettingsGroup, SettingsRow } from "../../components/ui/SettingsKit";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { safeTop } from "../../lib/safe-area";
import { planLabel } from "../../api/dashboard";
import { resolveMediaUrl } from "../../api/media";
import { UserAvatar } from "../../components/profile/UserAvatar";
import { ProfileSubscriptionCard } from "../../components/profile/ProfileSubscriptionCard";
import { useAvatarPhoto } from "../../hooks/useAvatarPhoto";
import { useAuth } from "../../auth/AuthContext";
import { useProfileDashboard } from "../../hooks/useProfileDashboard";
import { TAB_DOCK_CLEARANCE } from "../../hooks/useHideTabBar";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { useAppShell } from "../../lib/AppShellContext";
import { openMorphStack } from "../../lib/profile-nav";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import {
  SETTINGS_GROUP_BORDER,
  SETTINGS_GROUP_DIVIDER,
  SETTINGS_SCREEN_BG,
} from "../../theme/settings-premium";
import { typographyStyle } from "../../theme/typography";
import type { MorphPalette } from "../../theme/morph-appearance";
import { COMPONENT_DIMENSIONS, SPACING } from "../../theme/mobile-tokens";
import {
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "ProfileHome">;

const AVATAR_DP = 68;
const AVATAR_EDIT_DP = 24;

export function MorphProfileScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { signOut, user: authUser } = useAuth();
  const { dashboard, unreadCount, loading, error, refresh } = useProfileDashboard();
  const avatarPhoto = useAvatarPhoto(() => void refresh());
  const { colors: pal, fs } = useMorphAppearance();
  const { setShell, rememberTab } = useAppShell();

  const user = dashboard?.user ?? authUser;
  const avatarPath = authUser ? authUser.avatar : user?.avatar;
  const display =
    user?.full_name?.trim() ||
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    t("profile.guestName");
  const avatarUrl = resolveMediaUrl(avatarPath, { width: scale(240) });
  const sub = dashboard?.subscription;
  const usage = sub?.usage;
  const history = dashboard?.morph.history ?? [];
  const photoCount = dashboard?.morph.photo_count ?? 0;
  const plan = planLabel(sub);
  const days = sub?.days_remaining;
  const aiLimit = usage?.morph_ai_limit ?? 0;
  const aiRemain = usage?.morph_ai_remaining ?? 0;
  const subscriptionReady = Boolean(dashboard);

  const screenBg = SETTINGS_SCREEN_BG[pal.theme];
  const groupBorder = SETTINGS_GROUP_BORDER[pal.theme];
  const groupDivider = SETTINGS_GROUP_DIVIDER[pal.theme];
  const styles = makeStyles(pal, fs, screenBg, groupBorder, groupDivider);

  const profileSecondary = t("profile.editPersonal");
  const avatarBorder = SETTINGS_GROUP_BORDER[pal.theme];
  const editBadgeBg = pal.theme === "dark" ? pal.cardStrong : "#FFFFFF";

  const openSettings = () => navigation.navigate("Settings");
  const openPersonalInfo = () => navigation.navigate("PersonalInfo");
  const openSubscription = () =>
    navigation.navigate(sub?.has_active ? "Subscriptions" : "MorphPaywall");

  return (
    <View style={[styles.root, { paddingTop: safeTop(insets.top, 0) + verticalScale(SPACING.section) }]}>
      <StatusBar style={pal.theme === "dark" ? "light" : "dark"} />
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        bounces
        overScrollMode="never"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: TAB_DOCK_CLEARANCE + Math.max(insets.bottom, 16) + verticalScale(SPACING.comfortable) },
        ]}
        refreshControl={
          Platform.OS === "web" ? undefined : (
            <RefreshControl
              refreshing={loading && !!dashboard}
              onRefresh={refresh}
              tintColor={pal.fg}
            />
          )
        }
      >
        {error ? (
          <PressableFeedback onPress={refresh} style={styles.errorBanner}>
            <AppIcon name="alert" size="chevron" color={pal.destructive} strokeVariant="ui" />
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.errorRetry}>{t("common.retry")}</Text>
          </PressableFeedback>
        ) : null}

        <PressableFeedback
          onPress={openPersonalInfo}
          style={styles.profileRow}
          accessibilityRole="button"
          accessibilityLabel={t("profile.personalInfo")}
        >
          <View style={styles.avatarWrap}>
            <UserAvatar
              name={display}
              uri={avatarUrl}
              size={scale(AVATAR_DP)}
              busy={avatarPhoto.busy}
              plainPlaceholder
              plainInitialsFontSize={fs(20)}
            />
            <PressableFeedback
              onPress={avatarPhoto.openMenu}
              disabled={avatarPhoto.busy}
              accessibilityRole="button"
              accessibilityLabel={t("profile.avatarPick")}
              hitSlop={8}
              style={[
                styles.editBadge,
                { borderColor: avatarBorder, backgroundColor: editBadgeBg },
              ]}
            >
              <AppIcon name="pencil" size="inline" color={pal.fg} strokeVariant="ui" />
            </PressableFeedback>
          </View>
          <View style={styles.profileCopy}>
            <Text
              style={[typographyStyle("navigationTitle", fs), { color: pal.fg }]}
              allowFontScaling
              maxFontSizeMultiplier={2}
            >
              {display}
            </Text>
            <Text
              style={[typographyStyle("secondary", fs), { color: pal.muted, marginTop: verticalScale(6) }]}
              allowFontScaling
              maxFontSizeMultiplier={2}
            >
              {profileSecondary}
            </Text>
          </View>
          <NavChevron morph color={pal.muted} />
        </PressableFeedback>

        <ProfileSubscriptionCard
          ready={subscriptionReady}
          hasActive={Boolean(sub?.has_active)}
          aiLimit={aiLimit}
          aiRemain={aiRemain}
          plan={plan}
          days={days}
          onPress={openSubscription}
        />

        <View style={styles.quickRow}>
          <ProfileQuickAction
            pal={pal}
            styles={styles}
            icon="wallet"
            label={t("profile.wallet")}
            onPress={() => {
              setShell("morph");
              rememberTab("morph", "Profile");
              navigation.navigate("WalletGate");
            }}
          />
          <ProfileQuickAction
            pal={pal}
            styles={styles}
            icon="images"
            label={t("morph.looks")}
            meta={photoCount > 0 ? String(photoCount) : undefined}
            onPress={() => openMorphStack(navigation, "MorphHistory")}
          />
          <ProfileQuickAction
            pal={pal}
            styles={styles}
            icon="sparkles"
            label={t("morph.home.newTryOn")}
            onPress={() => openMorphStack(navigation, "MorphCapture")}
          />
        </View>

        <SettingsGroup morph minimalPremium>
          <SettingsRow
            morph
            minimalPremium
            title={t("profile.settings")}
            icon="settings"
            onPress={openSettings}
          />
          <SettingsRow
            morph
            minimalPremium
            title={t("profile.notifications")}
            icon="notifications"
            badge={unreadCount}
            onPress={() => navigation.navigate("Notifications")}
          />
          <SettingsRow
            morph
            minimalPremium
            title={t("profile.security")}
            icon="lock"
            onPress={() => navigation.navigate("Security")}
            last
          />
        </SettingsGroup>

        <View style={styles.sectionHead}>
          <AppText variant="sectionTitle" colorRole="primary">
            {t("profile.recentLooks")}
          </AppText>
          <PressableFeedback
            onPress={() => openMorphStack(navigation, "MorphHistory")}
            style={styles.viewAllRow}
            accessibilityRole="button"
            accessibilityLabel={t("profile.all")}
          >
            <AppText variant="bodyMedium" colorRole="primary">
              {t("profile.all")}
            </AppText>
            <NavChevron morph color={pal.muted} />
          </PressableFeedback>
        </View>

        {history.length === 0 ? (
          <PressableFeedback
            style={styles.emptyHistory}
            onPress={() => openMorphStack(navigation, "MorphCapture")}
            accessibilityRole="button"
          >
            <AppIcon name="camera" size="navigation" color={pal.fg} strokeVariant="ui" />
            <View style={styles.emptyCopy}>
              <AppText variant="rowLabel" colorRole="primary">
                {t("profile.firstTryOn")}
              </AppText>
              <AppText variant="metadata" colorRole="secondary">
                {t("profile.resultsSavedHere")}
              </AppText>
            </View>
            <NavChevron morph color={pal.muted} />
          </PressableFeedback>
        ) : (
          <ScrollView
            horizontal
            style={styles.historyScroll}
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            directionalLockEnabled
            contentContainerStyle={styles.historyRow}
          >
            {history.map((item) => {
              const uri = resolveMediaUrl(item.after_url || item.before_url, { width: scale(280) });
              return (
                <PressableFeedback
                  key={item.id}
                  onPress={() =>
                    openMorphStack(navigation, "MorphHistory", { generationId: item.id })
                  }
                  style={styles.thumb}
                  accessibilityRole="button"
                >
                  {uri ? (
                    <Image
                      source={{ uri }}
                      style={styles.thumbImg}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <View style={[styles.thumbImg, styles.thumbFallback]} />
                  )}
                  <View style={styles.thumbScrim} />
                  <Text style={styles.thumbTitle} numberOfLines={2}>
                    {item.title || "Look"}
                  </Text>
                </PressableFeedback>
              );
            })}
          </ScrollView>
        )}

        <SettingsGroup morph minimalPremium>
          <SettingsRow
            morph
            minimalPremium
            title={t("profile.logout")}
            icon="logout"
            destructive
            onPress={() => void signOut()}
            trailing={<></>}
            last
          />
        </SettingsGroup>
      </ScrollView>
      {avatarPhoto.picker}
    </View>
  );
}

function ProfileQuickAction({
  pal,
  styles,
  icon,
  label,
  meta,
  onPress,
}: {
  pal: MorphPalette;
  styles: ReturnType<typeof makeStyles>;
  icon: "wallet" | "images" | "sparkles";
  label: string;
  meta?: string;
  onPress: () => void;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      style={styles.quickTile}
      accessibilityRole="button"
      accessibilityLabel={meta ? `${label} ${meta}` : label}
    >
      <View style={styles.quickTop}>
        <AppIcon name={icon} size="navigation" color={pal.fg} strokeVariant="ui" />
        <NavChevron morph color={pal.muted} />
      </View>
      <View style={styles.quickBottom}>
        <Text style={styles.quickLabel} allowFontScaling maxFontSizeMultiplier={2}>
          {label}
        </Text>
        {meta ? (
          <Text style={styles.quickMeta} allowFontScaling maxFontSizeMultiplier={2}>
            {meta}
          </Text>
        ) : null}
      </View>
    </PressableFeedback>
  );
}

function makeStyles(
  pal: MorphPalette,
  fs: (n: number) => number,
  screenBg: string,
  groupBorder: string,
  groupDivider: string,
) {
  const cardBg = pal.theme === "dark" ? screenBg : "#FFFFFF";
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: screenBg },
    scroll: { flex: 1, minHeight: 0 },
    content: {
      paddingHorizontal: scale(SPACING.screen),
      flexGrow: 0,
    },
    errorBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: moderateScale(SPACING.compact),
      backgroundColor: "rgba(220, 38, 38, 0.1)",
      borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
      paddingHorizontal: scale(SPACING.iconText),
      paddingVertical: verticalScale(SPACING.compact),
      marginBottom: verticalScale(SPACING.iconText),
    },
    errorText: {
      flex: 1,
      ...typographyStyle("metadata", fs),
      color: pal.destructive,
      fontWeight: "500",
    },
    errorRetry: {
      ...typographyStyle("metadata", fs),
      color: pal.fg,
      fontWeight: "600",
    },
    profileRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: moderateScale(SPACING.iconText),
      marginBottom: verticalScale(SPACING.section),
      minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
    },
    profileCopy: {
      flex: 1,
      minWidth: 0,
      justifyContent: "center",
    },
    avatarWrap: {
      width: scale(AVATAR_DP),
      height: scale(AVATAR_DP),
      position: "relative",
      flexShrink: 0,
    },
    editBadge: {
      position: "absolute",
      right: 0,
      bottom: 0,
      zIndex: 2,
      width: scale(AVATAR_EDIT_DP),
      height: scale(AVATAR_EDIT_DP),
      borderRadius: scale(AVATAR_EDIT_DP / 2),
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    quickRow: {
      flexDirection: "row",
      gap: moderateScale(SPACING.compact),
      marginBottom: verticalScale(SPACING.iconText),
    },
    quickTile: {
      flex: 1,
      backgroundColor: cardBg,
      borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
      borderWidth: 1,
      borderColor: groupBorder,
      paddingHorizontal: scale(SPACING.iconText),
      paddingVertical: verticalScale(SPACING.iconText),
      minHeight: verticalScale(88),
      justifyContent: "space-between",
      shadowOpacity: 0,
      elevation: 0,
    },
    quickTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    quickBottom: { gap: verticalScale(2) },
    quickLabel: {
      ...typographyStyle("secondary", fs),
      color: pal.fg,
      fontWeight: "500",
    },
    quickMeta: {
      ...typographyStyle("metadata", fs),
      color: pal.muted,
    },
    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: verticalScale(SPACING.compact),
      marginBottom: verticalScale(SPACING.iconText),
    },
    viewAllRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: moderateScale(4),
      minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
    },
    emptyHistory: {
      flexDirection: "row",
      alignItems: "center",
      gap: moderateScale(SPACING.iconText),
      backgroundColor: cardBg,
      borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
      borderWidth: 1,
      borderColor: groupBorder,
      padding: scale(SPACING.iconText),
      marginBottom: verticalScale(SPACING.iconText),
    },
    emptyCopy: { flex: 1, gap: verticalScale(2) },
    historyScroll: { flexGrow: 0, marginBottom: verticalScale(SPACING.iconText) },
    historyRow: { gap: moderateScale(SPACING.compact), paddingBottom: verticalScale(SPACING.compact) },
    thumb: {
      width: scale(96),
      height: verticalScale(120),
      borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
      overflow: "hidden",
    },
    thumbImg: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
    thumbFallback: { backgroundColor: pal.iconTile },
    thumbScrim: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: verticalScale(48),
      backgroundColor: "rgba(0,0,0,0.35)",
    },
    thumbTitle: {
      position: "absolute",
      left: scale(SPACING.compact),
      right: scale(SPACING.compact),
      bottom: verticalScale(SPACING.compact),
      ...typographyStyle("caption", fs),
      color: "#FFFFFF",
      fontWeight: "500",
    },
  });
}