import { DynamicAppIcon as Ionicons } from "../../components/ui/DynamicAppIcon";
import type { AppIconName } from "../../lib/app-icons";
import { AppIcon } from "../../components/ui/AppIcon";
import { NavChevron } from "../../components/ui/NavChevron";
import { PressableFeedback } from "../../components/ui/PressableFeedback";
import { typographyStyle } from "../../theme/typography";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GestureHandlerRootView, ScrollView } from "react-native-gesture-handler";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useShellNavigation } from "../../lib/shell-nav";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { safeBottom, safeTop } from "../../lib/safe-area";
import type { MorphAiPrivacyDataCounts, MorphChatLimits } from "../../api/ai";
import { AiUsageLimitsPanel } from "../../components/settings/AiUsageLimitsPanel";
import { buildAiUsageFeatureRows } from "../../lib/ai-usage-limits";
import { useSubscriptions } from "../../hooks/useSubscriptions";
import { TelegramAppearancePanel } from "../../components/morph/TelegramAppearancePanel";
import { NativeHeaderIconButton } from "../../components/ui/NativeBackButton";
import { SettingsNavigationHeader } from "../../components/ui/SettingsNavigationHeader";
import { readInstalledAppMeta } from "../../lib/installed-app-meta";
import { morfWordmark, morfWordmarkWhite } from "../../branding/morf-logo";
import { Image } from "expo-image";
import { COMPONENT_DIMENSIONS, SPACING } from "../../theme/mobile-tokens";
import {
  deleteMorphAiPrivacyData,
  fetchMorphAiPrivacy,
  fetchMorphChatLimits,
  patchMorphAiPrivacy,
} from "../../api/ai";
import { deleteMyAccount } from "../../api/account";
import { resolveMediaUrl } from "../../api/media";
import { displayName } from "../../api/user";
import { UserAvatar } from "../../components/profile/UserAvatar";
import { useAvatarPhoto } from "../../hooks/useAvatarPhoto";
import { useAuth } from "../../auth/AuthContext";
import type { MorphChatThread } from "../../hooks/useMorphChat";
import {
  DEFAULT_MORPH_CHAT_PREFS,
  morphChatUsagePercent,
  readMorphChatLimitsSnapshot,
  readMorphChatPrefs,
  writeMorphChatPrefs,
  type MorphChatAdviceGender,
  type MorphChatPrefs,
  type MorphChatReplyLang,
  type MorphChatReplyStyle,
  type MorphVoiceId,
} from "../../lib/morph-chat-prefs";
import { MorphToggle } from "../../components/morph/MorphToggle";
import { PersonalInfoPanel } from "../profile/PersonalInfoPanel";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { appFontRegular, appFontSemibold } from "../../theme/app-font";
import { formatAccountEmail, isSyntheticAccountEmail } from "../../lib/account-display";
import {
  MorphHelpCenterView,
  MorphReportProblemView,
  MorphTicketThreadView,
} from "./MorphChatSupport";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = {
  limits: MorphChatLimits | null;
  threadCount: number;
  threads: MorphChatThread[];
  onClose: () => void;
  onClearAllChats: () => void | Promise<void>;
  onOpenSubscription: (planCode?: string) => void;
  onSaveHistoryOff?: () => void;
  onPreviewVoice?: (voiceId: MorphVoiceId) => void;
  voicePreviewing?: boolean;
};

type Page =
  | "hub"
  | "account"
  | "reply"
  | "chatbot"
  | "voice"
  | "limits"
  | "data"
  | "help"
  | "report"
  | "ticket"
  | "appearance";

type ChipOption<T extends string> = { value: T; label: string };

type ConfirmSpec = {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void | Promise<void>;
};

const SETTINGS_BG = { light: "#FFFFFF", dark: "#101010" } as const;

/** Variant 1 — Minimal Premium (hub grouped lists). */
const MINIMAL_GROUP_BORDER = { light: "#E8E8E8", dark: "#303030" } as const;
const MINIMAL_DIVIDER = { light: "#EEEEEE", dark: "#292929" } as const;
const SETTINGS_ICON_COL_W = 24;

function minimalHubChrome(theme: "light" | "dark") {
  return {
    groupBg: SETTINGS_BG[theme],
    groupBorder: MINIMAL_GROUP_BORDER[theme],
    divider: MINIMAL_DIVIDER[theme],
  };
}

function settingsRowDividerInset() {
  return (
    scale(SPACING.iconText) + scale(SETTINGS_ICON_COL_W) + moderateScale(SPACING.iconText)
  );
}
const ACCENT_BLUE = "#111111";
const AVATAR_TEAL = "#2A9B8F";
const DESTRUCTIVE_LIGHT = "#DC2626";
const DESTRUCTIVE_DARK = "#F87171";
/** @deprecated use theme `destructive` in components */
const DESTRUCTIVE = DESTRUCTIVE_LIGHT;
const WARN = "#FF9F0A";
const EMPTY_COUNTS: MorphAiPrivacyDataCounts = {
  chat_threads: 0,
  chat_messages: 0,
  looks: 0,
  selfies: 0,
  shares: 0,
};

function ChipRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ChipOption<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors: pal } = useMorphAppearance();
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: pal.iconTile },
              active && { backgroundColor: pal.theme === "dark" ? "#FFFFFF" : pal.fg },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.chipText,
                { color: pal.fg },
                active && { color: pal.theme === "dark" ? "#000000" : pal.bg },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SettingsSection({
  title,
  children,
  grouped,
}: {
  title?: string;
  children: ReactNode;
  /** Premium compact bordered group (Settings hub). */
  grouped?: boolean;
}) {
  const { colors: pal, fs } = useMorphAppearance();
  const chrome = minimalHubChrome(pal.theme);
  return (
    <View style={[styles.section, grouped && styles.sectionGrouped]}>
      {title ? (
        <Text
          style={[
            typographyStyle("sectionLabel", fs),
            styles.sectionTitle,
            { color: pal.muted },
          ]}
        >
          {title}
        </Text>
      ) : null}
      <View
        style={[
          styles.sectionBody,
          grouped && [
            styles.compactGroup,
            {
              backgroundColor: chrome.groupBg,
              borderColor: chrome.groupBorder,
            },
          ],
        ]}
      >
        {children}
      </View>
    </View>
  );
}

function SettingsItem({
  icon,
  title,
  subtitle,
  trailing,
  value,
  onPress,
  last,
  titleColor,
  iconColor,
  showChevron = true,
}: {
  icon: AppIconName;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  value?: string;
  onPress?: () => void;
  last?: boolean;
  titleColor?: string;
  iconColor?: string;
  showChevron?: boolean;
}) {
  const { colors: pal, fs } = useMorphAppearance();
  const chrome = minimalHubChrome(pal.theme);
  const titleStyle = typographyStyle("button", fs);
  const subtitleStyle = typographyStyle("metadata", fs);
  const valueStyle = typographyStyle("metadata", fs);
  const row = (
    <View style={styles.item}>
      <View style={styles.iconPlain}>
        <AppIcon name={icon} size="settings" color={iconColor ?? pal.fg} strokeVariant="ui" />
      </View>
      <View style={styles.itemMain}>
        <View style={styles.itemCopy}>
          <Text
            style={[titleStyle, { color: titleColor ?? pal.fg }]}
            allowFontScaling
            maxFontSizeMultiplier={2}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[subtitleStyle, { color: pal.muted }]}
              allowFontScaling
              maxFontSizeMultiplier={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {value ? (
          <Text
            style={[valueStyle, styles.itemValue, { color: pal.muted }]}
            numberOfLines={2}
            allowFontScaling
            maxFontSizeMultiplier={2}
          >
            {value}
          </Text>
        ) : null}
        {trailing}
        {onPress && showChevron ? <NavChevron morph color={pal.muted} /> : null}
      </View>
    </View>
  );

  return (
    <View style={styles.settingsItemWrap}>
      {onPress ? (
        <PressableFeedback
          onPress={onPress}
          pressedOpacity={0.92}
          accessibilityRole="button"
        >
          {row}
        </PressableFeedback>
      ) : (
        row
      )}
      {!last ? (
        <View style={styles.insetDividerRow}>
          <View style={[styles.insetDivider, { backgroundColor: chrome.divider }]} />
        </View>
      ) : null}
    </View>
  );
}

function PrefToggle({
  title,
  subtitle,
  value,
  onChange,
  last,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const { colors: pal, fs } = useMorphAppearance();
  return (
    <View style={styles.toggleRow}>
      <View style={[styles.toggleMain, !last && styles.itemBorder, !last && { borderBottomColor: pal.line }]}>
        <View style={styles.itemCopy}>
          <Text style={[styles.itemTitle, { color: pal.fg, fontSize: fs(15) }]}>{title}</Text>
          <Text style={[styles.itemSubtitle, { color: pal.muted, fontSize: fs(12) }]}>{subtitle}</Text>
        </View>
        <MorphToggle value={value} onChange={onChange} />
      </View>
    </View>
  );
}

function FieldBlock({
  title,
  subtitle,
  children,
  last,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  last?: boolean;
}) {
  const { colors: pal, fs } = useMorphAppearance();
  return (
    <View style={[styles.fieldBlock, !last && styles.fieldBorder, !last && { borderBottomColor: pal.line }]}>
      <Text style={[styles.itemTitle, { color: pal.fg, fontSize: fs(15) }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.itemSubtitle, { color: pal.muted, fontSize: fs(12) }]}>{subtitle}</Text>
      ) : null}
      {children}
    </View>
  );
}

function CloseButton({ onPress, label }: { onPress: () => void; label: string }) {
  const { colors: pal } = useMorphAppearance();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.closeBtn,
        { backgroundColor: pal.iconTile },
        pressed && styles.pressed,
      ]}
    >
      <AppIcon name="close" size="button" color={pal.fg} strokeVariant="ui" />
    </Pressable>
  );
}

function ConfirmSheet({
  spec,
  busy,
  onCancel,
  onConfirm,
}: {
  spec: ConfirmSpec;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { colors: pal, fs } = useMorphAppearance();
  return (
    <View style={styles.confirmRoot} accessibilityViewIsModal>
      <Pressable style={styles.confirmScrim} onPress={busy ? undefined : onCancel} />
      <View style={[styles.confirmCard, { backgroundColor: pal.card }]}>
        <Text style={[styles.confirmTitle, { color: pal.fg, fontSize: fs(17) }]}>{spec.title}</Text>
        <Text style={[styles.confirmBody, { color: pal.muted, fontSize: fs(14) }]}>{spec.body}</Text>
        <View style={styles.confirmRow}>
          <Pressable
            onPress={onCancel}
            disabled={busy}
            style={({ pressed }) => [styles.confirmNo, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.confirmNoText}>{spec.cancelLabel}</Text>
          </Pressable>
          <Pressable
            onPress={onConfirm}
            disabled={busy}
            style={({ pressed }) => [styles.confirmYes, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.confirmYesText}>{spec.confirmLabel}</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Morf AI sozlamalari — ko'rinish, limit, maxfiylik, ovoz. Chat va butun Morf AI uchun. */
export function MorphChatSettingsScreen({
  limits,
  threadCount,
  threads,
  onClose,
  onClearAllChats,
  onOpenSubscription,
  onSaveHistoryOff,
  onPreviewVoice: _onPreviewVoice,
  voicePreviewing: _voicePreviewing,
}: Props) {
  void _onPreviewVoice;
  void _voicePreviewing;
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { goMorph } = useShellNavigation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { user, signOut } = useAuth();
  const avatarPhoto = useAvatarPhoto();
  const { colors: pal, fs } = useMorphAppearance();
  const {
    me: subscriptionMe,
    plans: subscriptionPlans,
    loading: subLoading,
    error: subError,
    refresh: refreshSubscription,
  } = useSubscriptions();
  const destructive = pal.theme === "dark" ? DESTRUCTIVE_DARK : DESTRUCTIVE_LIGHT;
  const appMeta = useMemo(() => readInstalledAppMeta(), []);
  const [page, setPage] = useState<Page>("hub");
  const pageHistory = useRef<Page[]>([]);
  const [ticketId, setTicketId] = useState<number | null>(null);
  const [prefs, setPrefs] = useState<MorphChatPrefs | null>(null);
  const [snap, setSnap] = useState<MorphChatLimits | null>(limits);
  const [counts, setCounts] = useState<MorphAiPrivacyDataCounts>(EMPTY_COUNTS);
  const [dataBusy, setDataBusy] = useState(false);
  const [privacySynced, setPrivacySynced] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const name = useMemo(() => displayName(user), [user]);
  const avatarUrl = resolveMediaUrl(user?.avatar, { width: 240 });
  const emailRaw = user?.display_email || user?.email || "";
  const emailDisplay = useMemo(() => {
    const formatted = formatAccountEmail(emailRaw, t("chat.settings.emailEmpty"));
    if (formatted) return formatted;
    if (isSyntheticAccountEmail(emailRaw)) {
      return t("chat.settings.phoneAccount");
    }
    return t("chat.settings.emailEmpty");
  }, [emailRaw, t]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [p, stored] = await Promise.all([
        readMorphChatPrefs(),
        readMorphChatLimitsSnapshot(),
      ]);
      if (cancelled) return;
      setPrefs(p);
      if (limits) setSnap(limits);
      else if (stored) {
        setSnap({
          daily_limit: stored.daily_limit,
          daily_used: stored.daily_used,
          daily_remaining: stored.daily_remaining,
        });
      }
      try {
        const remote = await fetchMorphAiPrivacy();
        if (cancelled) return;
        setCounts(remote.data);
        setSnap(remote.limits);
        setPrivacySynced(true);
      } catch {
        try {
          const remoteLimits = await fetchMorphChatLimits();
          if (!cancelled) setSnap(remoteLimits);
        } catch {
          /* offline */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [limits]);

  useEffect(() => {
    void refreshSubscription();
  }, [refreshSubscription]);

  useEffect(() => {
    if (limits) setSnap(limits);
  }, [limits]);

  const patchPrefs = useCallback(
    async (patch: Partial<MorphChatPrefs>) => {
      const prevLimitNotify = prefs?.limitNotify;
      setPrefs((prev) => {
        const base = prev ?? { ...DEFAULT_MORPH_CHAT_PREFS };
        const next = { ...base, ...patch };
        void writeMorphChatPrefs(next);
        return next;
      });
      if (patch.saveHistory === false) onSaveHistoryOff?.();
      const serverPatch: Parameters<typeof patchMorphAiPrivacy>[0] = {};
      if (patch.privacyLocalOnly !== undefined) {
        serverPatch.privacy_local_only = patch.privacyLocalOnly;
      }
      if (patch.saveHistory !== undefined) serverPatch.save_chat_history = patch.saveHistory;
      if (patch.persistLooks !== undefined) serverPatch.persist_looks = patch.persistLooks;
      if (patch.limitNotify !== undefined) serverPatch.limit_notify = patch.limitNotify;
      if (patch.useTryOnContext !== undefined) {
        serverPatch.use_tryon_context = patch.useTryOnContext;
      }
      if (Object.keys(serverPatch).length) {
        try {
          const remote = await patchMorphAiPrivacy(serverPatch);
          setCounts(remote.data);
          setSnap(remote.limits);
          setPrivacySynced(true);
          setActionError(null);
        } catch (err) {
          if (patch.limitNotify !== undefined && prevLimitNotify !== undefined) {
            setPrefs((prev) => (prev ? { ...prev, limitNotify: prevLimitNotify } : prev));
            void writeMorphChatPrefs({
              ...(prefs ?? DEFAULT_MORPH_CHAT_PREFS),
              limitNotify: prevLimitNotify,
            });
          }
          setActionError(
            err instanceof Error && err.message.trim()
              ? err.message
              : t("chat.settings.dataFail"),
          );
        }
      }
    },
    [onSaveHistoryOff, prefs, t],
  );

  const confirmClear = useCallback(() => {
    setActionError(null);
    setConfirm({
      title: t("chat.settings.clearTitle"),
      body: t("chat.settings.clearBody"),
      confirmLabel: t("chat.settings.clearConfirm"),
      cancelLabel: t("chat.settings.clearCancel"),
      onConfirm: async () => {
        try {
          await deleteMyAccount();
          await signOut();
        } catch (err) {
          setActionError(
            err instanceof Error && err.message.trim()
              ? err.message
              : t("chat.settings.clearFail"),
          );
          throw err;
        }
      },
    });
  }, [signOut, t]);

  const exportChats = useCallback(async () => {
    if (!threads.length) {
      Alert.alert(t("chat.settings.exportTitle"), t("chat.settings.exportEmpty"));
      return;
    }
    const blocks = threads.map((th, i) => {
      const lines = th.messages
        .filter((m) => (m.content || "").trim())
        .map((m) => `${m.role === "user" ? "Siz" : "Morf"}: ${(m.content || "").trim()}`);
      return `${i + 1}. ${th.title}\n${lines.join("\n")}`;
    });
    const message = `Morf AI\n\n${blocks.join("\n\n---\n\n")}`;
    try {
      await Share.share({ message, title: t("chat.settings.exportTitle") });
    } catch {
      Alert.alert(t("chat.settings.exportTitle"), t("chat.settings.exportFail"));
    }
  }, [t, threads]);

  const wipeServerKind = useCallback(
    (kind: "chats" | "looks" | "selfies" | "shares" | "all", title: string, body: string) => {
      setActionError(null);
      setConfirm({
        title,
        body,
        confirmLabel: t("common.yes"),
        cancelLabel: t("common.no"),
        onConfirm: async () => {
          setDataBusy(true);
          try {
            const remote = await deleteMorphAiPrivacyData(kind);
            setCounts(remote.data);
            if (kind === "chats" || kind === "all") await onClearAllChats();
          } catch (err) {
            setActionError(
              err instanceof Error && err.message.trim()
                ? err.message
                : t("chat.settings.dataFail"),
            );
            throw err;
          } finally {
            setDataBusy(false);
          }
        },
      });
    },
    [onClearAllChats, t],
  );

  const togglePrivacyLocal = useCallback(
    (value: boolean) => {
      if (value) {
        setActionError(null);
        setConfirm({
          title: t("chat.settings.privacyOnTitle"),
          body: t("chat.settings.privacyOnBody"),
          confirmLabel: t("common.yes"),
          cancelLabel: t("common.no"),
          onConfirm: () => patchPrefs({ privacyLocalOnly: true }),
        });
        return;
      }
      void patchPrefs({ privacyLocalOnly: false });
    },
    [patchPrefs, t],
  );

  const usagePct = morphChatUsagePercent(snap);
  const usageRows = useMemo(
    () => buildAiUsageFeatureRows(subscriptionMe, snap),
    [subscriptionMe, snap],
  );
  const hubUsageLabel = useMemo(() => {
    const chat = usageRows.find((r) => r.id === "chat");
    if (chat?.progressPct != null) return t("chat.settings.limitValue", { pct: chat.progressPct });
    const tryOn = usageRows.find((r) => r.id === "try_on");
    if (tryOn?.progressPct != null) return t("chat.settings.limitValue", { pct: tryOn.progressPct });
    if (usagePct > 0) return t("chat.settings.limitValue", { pct: usagePct });
    return t("chat.settings.limitSummary", { count: usageRows.length });
  }, [t, usagePct, usageRows]);
  const appLanguageLabel = useMemo(() => {
    const code = (i18n.resolvedLanguage || i18n.language || "uz").slice(0, 2);
    if (code === "ru") return t("profile.languageRu");
    if (code === "en") return t("profile.languageEn");
    return t("profile.languageUz");
  }, [i18n.language, i18n.resolvedLanguage, t]);

  const appearanceLabel = useMemo(
    () =>
      pal.theme === "dark" ? t("chat.settings.themeDark") : t("chat.settings.themeLight"),
    [pal.theme, t],
  );

  const limitNotifyLabel = useMemo(
    () =>
      prefs?.limitNotify
        ? t("chat.settings.limitNotifyOn")
        : t("chat.settings.limitNotifyOff"),
    [prefs?.limitNotify, t],
  );

  const openAbout = useCallback(() => {
    onClose();
    navigation.navigate("AboutApp");
  }, [navigation, onClose]);

  const runConfirm = useCallback(() => {
    if (!confirm || confirmBusy) return;
    void (async () => {
      setConfirmBusy(true);
      try {
        await confirm.onConfirm();
        setConfirm(null);
      } catch {
        setConfirm(null);
      } finally {
        setConfirmBusy(false);
      }
    })();
  }, [confirm, confirmBusy]);

  const langOptions: ChipOption<MorphChatReplyLang>[] = [
    { value: "app", label: t("chat.settings.langApp") },
    { value: "uz", label: t("chat.settings.langUz") },
    { value: "ru", label: t("chat.settings.langRu") },
  ];
  const styleOptions: ChipOption<MorphChatReplyStyle>[] = [
    { value: "short", label: t("chat.settings.styleShort") },
    { value: "detailed", label: t("chat.settings.styleDetailed") },
    { value: "barber", label: t("chat.settings.styleBarber") },
  ];
  const genderOptions: ChipOption<MorphChatAdviceGender>[] = [
    { value: "auto", label: t("chat.settings.genderAuto") },
    { value: "male", label: t("chat.settings.genderMale") },
    { value: "female", label: t("chat.settings.genderFemale") },
  ];
  const pageTitle =
    page === "account"
      ? t("profile.personalInfo")
      : page === "reply"
      ? t("chat.settings.replyGroup")
      : page === "chatbot"
        ? t("chat.settings.aiGroup")
        : page === "voice"
          ? t("chat.settings.voiceInput")
          : page === "appearance"
            ? t("chat.settings.appearance")
          : page === "limits"
            ? t("chat.settings.aiLimitsTitle")
            : page === "data"
              ? t("chat.settings.dataGroup")
          : page === "help"
          ? t("chat.settings.helpCenter")
          : page === "report"
            ? t("chat.settings.reportProblem")
            : page === "ticket"
              ? t("chat.support.ticketTitle")
              : t("profile.settings");

  const openPage = useCallback((next: Page) => {
    setPage((current) => {
      pageHistory.current.push(current);
      return next;
    });
  }, []);

  const onBack = () => {
    const prev = pageHistory.current.pop();
    if (prev) setPage(prev);
    else onClose();
  };

  const openTicket = (id: number, _from: "help" | "report") => {
    setTicketId(id);
    openPage("ticket");
  };

  const settingsBg = SETTINGS_BG[pal.theme];
  const topPad = safeTop(insets.top, 0);
  // Aniq viewport: aks holda ScrollView kontent bo'yicha cho'ziladi,
  // navigator/modal pastini kesadi va scroll ishlamaydi.
  const scrollViewport = Math.max(
    verticalScale(220),
    windowHeight - topPad - verticalScale(56),
  );

  return (
    <GestureHandlerRootView
      style={[styles.root, { paddingTop: topPad, backgroundColor: settingsBg }]}
    >
      <StatusBar style={pal.status} />

      {page === "hub" ? (
        <SettingsNavigationHeader
          title={t("profile.settings")}
          onBack={onClose}
          backAccessibilityLabel={t("chat.errorDismissA11y")}
          right={
            <NativeHeaderIconButton
              name="info"
              onPress={openAbout}
              accessibilityLabel={t("about.title")}
              color={pal.fg}
              backgroundColor={pal.card}
              iconSize="settingsHeader"
            />
          }
        />
      ) : (
        <SettingsNavigationHeader
          title={pageTitle}
          onBack={onBack}
          backAccessibilityLabel={t("common.back")}
        />
      )}

      {page === "ticket" && ticketId ? (
        <View
          style={[
            styles.content,
            styles.scroll,
            { height: scrollViewport, paddingBottom: safeBottom(insets.bottom, 0) },
          ]}
        >
          <MorphTicketThreadView ticketId={ticketId} />
        </View>
      ) : page === "appearance" ? (
        <View style={[styles.scroll, { height: scrollViewport }]}>
          <TelegramAppearancePanel bottomInset={Math.max(insets.bottom, 16)} />
        </View>
      ) : (
      <ScrollView
        style={[styles.scroll, { height: scrollViewport }]}
        contentContainerStyle={[
          styles.content,
          page === "hub" && styles.hubScrollContent,
          page === "hub" && styles.hubContent,
          { paddingBottom: safeBottom(insets.bottom, verticalScale(28)) },
        ]}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        scrollEnabled
        bounces
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
      >
        {actionError ? (
          <View style={styles.errorBanner}>
            <AppIcon name="alert" size="button" color={DESTRUCTIVE} strokeVariant="ui" />
            <Text style={styles.errorText}>{actionError}</Text>
          </View>
        ) : null}
        {page === "hub" ? (
          <>
            <Pressable
              onPress={() => openPage("account")}
              style={({ pressed }) => [styles.profileRow, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t("profile.personalInfo")}
            >
              <UserAvatar
                name={name}
                uri={avatarUrl}
                size={scale(54)}
                busy={avatarPhoto.busy}
                onPress={avatarPhoto.openMenu}
                plainPlaceholder
                plainInitialsFontSize={fs(16)}
              />
              <View style={styles.profileCopy}>
                <Text
                  style={[
                    typographyStyle("sectionTitle", fs),
                    { color: pal.fg },
                  ]}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                  allowFontScaling
                  maxFontSizeMultiplier={2}
                >
                  {name}
                </Text>
                <Text
                  style={[typographyStyle("metadata", fs), { color: pal.muted }]}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                  allowFontScaling
                  maxFontSizeMultiplier={2}
                >
                  {emailDisplay}
                </Text>
              </View>
              <NavChevron morph color={pal.muted} />
            </Pressable>

            {!prefs ? (
              <View style={styles.hubSkeleton}>
                <View style={[styles.skeletonGroup, { borderColor: minimalHubChrome(pal.theme).groupBorder }]} />
                <View style={[styles.skeletonGroup, { borderColor: minimalHubChrome(pal.theme).groupBorder }]} />
                <View style={[styles.skeletonGroup, { borderColor: minimalHubChrome(pal.theme).groupBorder }]} />
              </View>
            ) : (
              <>
                <SettingsSection grouped>
                  <SettingsItem
                    icon="userRound"
                    title={t("profile.personalInfo")}
                    onPress={() => openPage("account")}
                  />
                  <SettingsItem
                    icon="sliders"
                    title={t("chat.settings.personalization")}
                    onPress={() => openPage("reply")}
                  />
                  <SettingsItem
                    icon="globe"
                    title={t("profile.language")}
                    value={appLanguageLabel}
                    onPress={() => navigation.navigate("Language")}
                    last
                  />
                </SettingsSection>

                <SettingsSection grouped>
                  <SettingsItem
                    icon={pal.theme === "dark" ? "moon" : "sun"}
                    title={t("chat.settings.appearance")}
                    value={appearanceLabel}
                    onPress={() => openPage("appearance")}
                  />
                  <SettingsItem
                    icon="usageChart"
                    title={t("chat.settings.usageAndLimits")}
                    value={hubUsageLabel}
                    onPress={() => openPage("limits")}
                  />
                  <SettingsItem
                    icon="notifications"
                    title={t("chat.settings.limitNotify")}
                    value={limitNotifyLabel}
                    onPress={() => openPage("limits")}
                  />
                  <SettingsItem
                    icon="scan"
                    title={t("chat.settings.hairAnalysis")}
                    onPress={() => {
                      onClose();
                      goMorph(navigation, "MorphCare", {
                        screen: "CareHome",
                        params: { retakeQuiz: true },
                      });
                    }}
                  />
                  <SettingsItem
                    icon="headphones"
                    title={t("chat.settings.helpCenter")}
                    onPress={() => openPage("help")}
                  />
                  <SettingsItem
                    icon="shield"
                    title={t("about.privacyPolicy")}
                    onPress={() => navigation.navigate("PrivacyPolicy")}
                  />
                  <SettingsItem
                    icon="info"
                    title={t("about.title")}
                    onPress={openAbout}
                    last
                  />
                </SettingsSection>

                <SettingsSection grouped>
                  <SettingsItem
                    icon="logout"
                    title={t("profile.logout")}
                    titleColor={destructive}
                    iconColor={destructive}
                    onPress={() => void signOut()}
                    showChevron={false}
                    last
                  />
                </SettingsSection>

                <View style={styles.settingsFooter}>
                  <Image
                    source={pal.theme === "dark" ? morfWordmarkWhite : morfWordmark}
                    style={styles.morfMark}
                    contentFit="contain"
                    accessibilityLabel={t("nav.morphAi")}
                  />
                  <Text style={[typographyStyle("footerVersion", fs), { color: pal.muted }]}>
                    {appMeta.appName} · {appMeta.version}
                  </Text>
                </View>
              </>
            )}
          </>
        ) : null}

        {page === "account" ? (
          <>
            <PersonalInfoPanel />
            <SettingsSection grouped>
              <SettingsItem
                icon="lock"
                title={t("chat.settings.privacyLocal")}
                subtitle={
                  prefs?.privacyLocalOnly
                    ? t("chat.settings.privacyOn")
                    : t("chat.settings.privacyOff")
                }
                onPress={() => openPage("data")}
              />
              <SettingsItem
                icon="folder"
                title={t("chat.settings.dataGroup")}
                subtitle={t("chat.settings.dataHubHint", {
                  chats: counts.chat_threads,
                  looks: counts.looks,
                })}
                onPress={() => openPage("data")}
              />
              <SettingsItem
                icon="trash"
                title={t("chat.settings.clearChats")}
                titleColor={destructive}
                iconColor={destructive}
                onPress={confirmClear}
                last
              />
            </SettingsSection>
          </>
        ) : null}

        {page === "reply" && prefs ? (
          <SettingsSection>
            <FieldBlock
              title={t("chat.settings.replyLang")}
              subtitle={t("chat.settings.replyLangHint")}
            >
              <ChipRow
                options={langOptions}
                value={prefs.replyLang}
                onChange={(v) => void patchPrefs({ replyLang: v })}
              />
            </FieldBlock>
            <FieldBlock
              title={t("chat.settings.replyStyle")}
              subtitle={t("chat.settings.replyStyleHint")}
            >
              <ChipRow
                options={styleOptions}
                value={prefs.replyStyle}
                onChange={(v) => void patchPrefs({ replyStyle: v })}
              />
            </FieldBlock>
            <FieldBlock
              title={t("chat.settings.adviceGender")}
              subtitle={t("chat.settings.adviceGenderHint")}
              last
            >
              <ChipRow
                options={genderOptions}
                value={prefs.adviceGender}
                onChange={(v) => void patchPrefs({ adviceGender: v })}
              />
            </FieldBlock>
          </SettingsSection>
        ) : null}

        {page === "voice" && prefs ? (
          <SettingsSection>
            <View style={styles.voiceBlocked}>
              <AppIcon name="micOff" size="settings" color="#A3A3A3" strokeVariant="ui" />
              <Text style={[styles.voiceBlockedTitle, { color: pal.muted }]}>
                {t("chat.settings.voiceInput")}
              </Text>
              <Text style={[styles.voiceBlockedSub, { color: pal.muted }]}>
                {t("chat.settings.voiceSoon")}
              </Text>
            </View>
          </SettingsSection>
        ) : null}

        {page === "help" ? (
          <MorphHelpCenterView onOpenTicket={(id) => openTicket(id, "help")} />
        ) : null}

        {page === "report" ? (
          <MorphReportProblemView onOpenTicket={(id) => openTicket(id, "report")} />
        ) : null}

        {page === "limits" && prefs ? (
          <AiUsageLimitsPanel
            me={subscriptionMe}
            plans={subscriptionPlans}
            chatLimits={snap}
            meLoading={subLoading}
            limitsLoading={!snap && !limits}
            plansLoading={subLoading}
            meError={subError}
            limitNotify={prefs.limitNotify}
            onLimitNotifyChange={(v) => void patchPrefs({ limitNotify: v })}
            onUpgrade={onOpenSubscription}
            onRetry={() => {
              refreshSubscription();
              void fetchMorphChatLimits()
                .then(setSnap)
                .catch(() => undefined);
            }}
          />
        ) : null}

        {page === "data" && prefs ? (
          <>
            <Text style={styles.pageLead}>{t("chat.settings.dataLead")}</Text>
            <SettingsSection title={t("chat.settings.dataServer")}>
              <SettingsItem
                    icon="chat"
                title={t("chat.settings.dataChats")}
                value={String(counts.chat_threads)}
                showChevron={false}
              />
              <SettingsItem
                icon="images"
                title={t("chat.settings.dataLooks")}
                value={String(counts.looks)}
                showChevron={false}
              />
              <SettingsItem
                icon="camera"
                title={t("chat.settings.dataSelfies")}
                value={String(counts.selfies)}
                showChevron={false}
              />
              <SettingsItem
                    icon="share"
                title={t("chat.settings.dataShares")}
                value={String(counts.shares)}
                showChevron={false}
                last
              />
            </SettingsSection>
            {!privacySynced ? (
              <Text style={styles.syncHint}>{t("chat.settings.dataOffline")}</Text>
            ) : null}
            <SettingsSection title={t("chat.settings.privacyGroup")}>
              <PrefToggle
                title={t("chat.settings.privacyLocal")}
                subtitle={t("chat.settings.privacyLocalHint")}
                value={prefs.privacyLocalOnly}
                onChange={togglePrivacyLocal}
              />
              <PrefToggle
                title={t("chat.settings.saveHistory")}
                subtitle={t("chat.settings.saveHistoryHint")}
                value={prefs.saveHistory}
                onChange={(v) => void patchPrefs({ saveHistory: v })}
              />
              <PrefToggle
                title={t("chat.settings.persistLooks")}
                subtitle={t("chat.settings.persistLooksHint")}
                value={prefs.persistLooks}
                onChange={(v) => void patchPrefs({ persistLooks: v })}
                last
              />
            </SettingsSection>
            <SettingsSection title={t("chat.settings.dataActions")}>
              <SettingsItem
                icon="download"
                title={t("chat.settings.exportChats")}
                subtitle={t("chat.settings.exportChatsHint", { count: threadCount })}
                onPress={() => void exportChats()}
              />
              <SettingsItem
                icon="trash"
                title={t("chat.settings.deleteServerChats")}
                subtitle={t("chat.settings.deleteServerChatsHint", {
                  count: counts.chat_threads,
                })}
                titleColor={DESTRUCTIVE}
                iconColor={DESTRUCTIVE}
                onPress={() =>
                  wipeServerKind(
                    "chats",
                    t("chat.settings.deleteServerChats"),
                    t("chat.settings.deleteServerChatsBody"),
                  )
                }
              />
              <SettingsItem
                icon="trash"
                title={t("chat.settings.deleteLooks")}
                subtitle={t("chat.settings.deleteLooksHint", { count: counts.looks })}
                titleColor={DESTRUCTIVE}
                iconColor={DESTRUCTIVE}
                onPress={() =>
                  wipeServerKind(
                    "looks",
                    t("chat.settings.deleteLooks"),
                    t("chat.settings.deleteLooksBody"),
                  )
                }
              />
              <SettingsItem
                icon="trash"
                title={t("chat.settings.deleteSelfies")}
                subtitle={t("chat.settings.deleteSelfiesHint", { count: counts.selfies })}
                titleColor={DESTRUCTIVE}
                iconColor={DESTRUCTIVE}
                onPress={() =>
                  wipeServerKind(
                    "selfies",
                    t("chat.settings.deleteSelfies"),
                    t("chat.settings.deleteSelfiesBody"),
                  )
                }
                last
              />
            </SettingsSection>
            {dataBusy ? (
              <ActivityIndicator color="#FFFFFF" style={{ marginTop: 12 }} />
            ) : null}
          </>
        ) : null}

        {page === "chatbot" && prefs ? (
          <SettingsSection>
            <PrefToggle
              title={t("chat.settings.streaming")}
              subtitle={t("chat.settings.streamingHint")}
              value={prefs.streaming}
              onChange={(v) => void patchPrefs({ streaming: v })}
            />
            <PrefToggle
              title={t("chat.settings.useContext")}
              subtitle={t("chat.settings.useContextHint")}
              value={prefs.useTryOnContext}
              onChange={(v) => void patchPrefs({ useTryOnContext: v })}
              last
            />
          </SettingsSection>
        ) : null}

      </ScrollView>
      )}
      {confirm ? (
        <ConfirmSheet
          spec={confirm}
          busy={confirmBusy}
          onCancel={() => {
            if (!confirmBusy) setConfirm(null);
          }}
          onConfirm={runConfirm}
        />
      ) : null}
      {avatarPhoto.picker}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    position: "relative",
  },
  scroll: {
    width: "100%",
    alignSelf: "stretch",
    flexGrow: 0,
  },
  closeBtn: {
    width: scale(32),
    height: scale(32),
    borderRadius: moderateScale(16),
    backgroundColor: "#2C2C2E",
    alignItems: "center",
    justifyContent: "center",
  },
  backBtn: {
    width: scale(32),
    height: scale(32),
    borderRadius: moderateScale(16),
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: scale(SPACING.screen),
    paddingTop: verticalScale(SPACING.micro),
    gap: 0,
  },
  hubScrollContent: {
    flexGrow: 1,
  },
  hubContent: {
    paddingTop: verticalScale(26),
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
    marginBottom: verticalScale(26),
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  profileCopy: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    gap: verticalScale(4),
  },
  hubSkeleton: {
    gap: verticalScale(10),
    marginTop: verticalScale(SPACING.compact),
  },
  skeletonGroup: {
    height: verticalScale(132),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: 1,
    opacity: 0.28,
  },
  compactGroup: {
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: 1,
    overflow: "hidden",
    paddingVertical: verticalScale(SPACING.micro),
    shadowOpacity: 0,
    elevation: 0,
  },
  settingsItemWrap: {
    width: "100%",
  },
  insetDividerRow: {
    paddingLeft: settingsRowDividerInset(),
    paddingRight: scale(SPACING.iconText),
  },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    width: "100%",
  },
  sectionGrouped: {
    marginBottom: verticalScale(10),
  },
  settingsFooter: {
    alignItems: "center",
    marginTop: verticalScale(24),
    flexGrow: 1,
    gap: verticalScale(5),
    paddingBottom: verticalScale(SPACING.compact),
  },
  morfMark: {
    width: scale(76),
    height: verticalScale(18),
  },
  profileBlock: {
    alignItems: "center",
    paddingTop: verticalScale(4),
    paddingBottom: verticalScale(24),
  },
  avatarWrap: {
    width: scale(78),
    height: scale(78),
    marginBottom: verticalScale(12),
    position: "relative",
  },
  avatar: {
    width: scale(88),
    height: scale(88),
    borderRadius: moderateScale(44),
    backgroundColor: AVATAR_TEAL,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    ...appFontSemibold,
    fontSize: fontSize(26),
    color: "#FFFFFF",
    letterSpacing: 0.4,
  },
  editBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    zIndex: 2,
    width: scale(28),
    height: scale(28),
    borderRadius: moderateScale(14),
    backgroundColor: "#2C2C2E",
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  profileName: {
    letterSpacing: -0.3,
    textAlign: "center",
  },
  section: {
    marginBottom: 0,
  },
  sectionTitle: {
    marginBottom: verticalScale(8),
  },
  sectionBody: {},
  limitBarWrap: {
    marginTop: verticalScale(8),
    width: "100%",
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
    gap: moderateScale(SPACING.iconText),
    paddingHorizontal: scale(SPACING.iconText),
    paddingVertical: verticalScale(2),
  },
  iconPlain: {
    width: scale(SETTINGS_ICON_COL_W),
    alignItems: "center",
    justifyContent: "center",
  },
  iconTile: {
    width: scale(34),
    height: scale(34),
    borderRadius: moderateScale(10),
    backgroundColor: "#2C2C2E",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginRight: scale(14),
  },
  itemMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 0,
    gap: moderateScale(SPACING.compact),
    minWidth: 0,
  },
  itemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemCopy: {
    flex: 1,
    minWidth: 0,
    paddingRight: scale(8),
  },
  itemTitle: {
    ...appFontRegular,
    fontSize: fontSize(16),
    letterSpacing: -0.2,
  },
  itemSubtitle: {
    marginTop: verticalScale(2),
    ...appFontRegular,
    fontSize: fontSize(13),
    lineHeight: fontSize(18),
  },
  itemValue: {
    flexShrink: 1,
    textAlign: "right",
    maxWidth: "42%",
  },
  toggleRow: {},
  toggleMain: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: verticalScale(12),
    paddingRight: scale(14),
    gap: moderateScale(10),
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  destructiveSection: {
    marginTop: verticalScale(8),
    marginBottom: verticalScale(12),
  },
  destructiveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(12),
    minHeight: verticalScale(56),
  },
  destructiveText: {
    color: DESTRUCTIVE,
  },
  fieldBlock: {
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(14),
    gap: moderateScale(10),
  },
  fieldBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: moderateScale(8),
    marginTop: verticalScale(4),
  },
  chip: {
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(10),
    backgroundColor: "#2C2C2E",
  },
  chipActive: {
    backgroundColor: "#FFFFFF",
  },
  chipText: {
    ...appFontSemibold,
    fontSize: fontSize(12),
    color: "#EBEBF5",
  },
  chipTextActive: {
    color: "#000000",
  },
  voiceRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: scale(16),
    paddingRight: scale(10),
    minHeight: verticalScale(64),
    gap: moderateScale(8),
  },
  voiceBlocked: {
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(8),
    paddingVertical: verticalScale(28),
    paddingHorizontal: scale(20),
    opacity: 0.72,
  },
  voiceBlockedTitle: {
    ...appFontSemibold,
    fontSize: fontSize(16),
    textAlign: "center",
  },
  voiceBlockedSub: {
    ...appFontRegular,
    fontSize: fontSize(13),
    textAlign: "center",
    lineHeight: fontSize(18),
  },
  voiceMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: verticalScale(12),
    gap: moderateScale(8),
  },
  voiceDot: {
    width: scale(22),
    height: scale(22),
    borderRadius: moderateScale(11),
    borderWidth: 1.5,
    borderColor: "#3A3A3C",
  },
  previewBtn: {
    width: scale(32),
    height: scale(32),
    borderRadius: moderateScale(16),
    backgroundColor: "#2C2C2E",
    alignItems: "center",
    justifyContent: "center",
  },
  warnBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(10),
    marginBottom: verticalScale(16),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(14),
    backgroundColor: "rgba(255, 159, 10, 0.16)",
  },
  warnText: {
    flex: 1,
    ...appFontSemibold,
    fontSize: fontSize(13),
    lineHeight: fontSize(18),
    color: WARN,
    },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(10),
    marginBottom: verticalScale(16),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(14),
    backgroundColor: "rgba(255, 69, 58, 0.14)",
  },
  errorText: {
    flex: 1,
    ...appFontRegular,
    fontSize: fontSize(13),
    lineHeight: fontSize(18),
    color: DESTRUCTIVE,
  },
  meterBlock: {
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(20),
    paddingBottom: verticalScale(18),
    alignItems: "center",
    gap: moderateScale(16),
  },
  meterRingWrap: {
    width: scale(156),
    height: scale(156),
    alignItems: "center",
    justifyContent: "center",
  },
  meterCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  meterPctBig: {
    ...appFontSemibold,
    fontSize: fontSize(36),
    color: "#FFFFFF",
    letterSpacing: -1,
  },
  meterStats: {
    width: "100%",
    flexDirection: "row",
    gap: moderateScale(10),
  },
  meterStat: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
    backgroundColor: "#2C2C2E",
    borderRadius: moderateScale(12),
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(10),
  },
  meterDot: {
    width: scale(8),
    height: scale(8),
    borderRadius: moderateScale(4),
  },
  meterStatLabel: {
    ...appFontRegular,
    fontSize: fontSize(11),
    color: "#8E8E93",
  },
  meterStatValue: {
    ...appFontSemibold,
    fontSize: fontSize(15),
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  meterCap: {
    ...appFontRegular,
    fontSize: fontSize(12),
    color: "#8E8E93",
  },
  confirmRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 40,
    justifyContent: "center",
    paddingHorizontal: scale(28),
  },
  confirmScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.62)",
  },
  confirmCard: {
    backgroundColor: "#1C1C1E",
    borderRadius: moderateScale(18),
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(22),
    paddingBottom: verticalScale(16),
    gap: moderateScale(10),
  },
  confirmTitle: {
    ...appFontSemibold,
    fontSize: fontSize(17),
    color: "#FFFFFF",
    letterSpacing: -0.3,
    textAlign: "center",
  },
  confirmBody: {
    ...appFontRegular,
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: "#8E8E93",
    textAlign: "center",
    marginBottom: verticalScale(6),
  },
  confirmRow: {
    flexDirection: "row",
    gap: moderateScale(10),
  },
  confirmNo: {
    flex: 1,
    height: verticalScale(44),
    borderRadius: moderateScale(12),
    backgroundColor: "#2C2C2E",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmNoText: {
    ...appFontSemibold,
    fontSize: fontSize(15),
    color: "#FFFFFF",
  },
  confirmYes: {
    flex: 1,
    height: verticalScale(44),
    borderRadius: moderateScale(12),
    backgroundColor: DESTRUCTIVE,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmYesText: {
    ...appFontSemibold,
    fontSize: fontSize(15),
    color: "#FFFFFF",
  },
  pageLead: {
    marginBottom: verticalScale(16),
    marginHorizontal: scale(4),
    ...appFontRegular,
    fontSize: fontSize(13),
    lineHeight: fontSize(19),
    color: "#8E8E93",
  },
  syncHint: {
    marginTop: -verticalScale(12),
    marginBottom: verticalScale(16),
    marginHorizontal: scale(12),
    ...appFontRegular,
    fontSize: fontSize(11),
    color: "#8E8E93",
  },
  pressed: {
    opacity: 0.72,
  },
});
