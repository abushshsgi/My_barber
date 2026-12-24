import type { IoniconName } from "../../lib/ionicon-types";
import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../../components/ui/DynamicAppIcon";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Clipboard from "expo-clipboard";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeBackButton } from "../../components/ui/NativeBackButton";
import { safeBottom, safeTop } from "../../lib/safe-area";
import { useAuth } from "../../auth/AuthContext";
import { useHideTabBar } from "../../hooks/useHideTabBar";
import { useWalletMe } from "../../hooks/useWallet";
import { formatSomLabel } from "../../lib/wallet-format";
import type { WalletStackParamList } from "../../navigation/WalletStack";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<WalletStackParamList, "WalletRequisites">;

function useReqChrome() {
  const pal = useShellTheme();
  const styles = useMemo(
    () => createReqStyles(pal),
    [pal.bg, pal.fg, pal.muted, pal.card, pal.iconTile, pal.border],
  );
  return { pal, styles };
}

function groupNumber(raw: string): string {
  const d = raw.replace(/\D/g, "");
  if (!d) return "—";
  return d.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

/** Mening kartam — soft list layout (plastic cardsiz). */
export function WalletRequisitesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { pal, styles } = useReqChrome();
  useHideTabBar();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const me = useWalletMe();
  const [copied, setCopied] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      me.refresh();
      // refresh stable via useCallback in hook
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [me.refresh]),
  );

  const fullName = useMemo(() => {
    const fromParts = [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim();
    return fromParts || user?.full_name?.trim() || "—";
  }, [user]);

  const cardholder = me.card?.cardholder_name?.trim() || fullName;
  const walletRaw = me.walletNumber || "";
  const masked = walletRaw
    ? `•••• •••• •••• ${walletRaw.replace(/\D/g, "").slice(-4) || "----"}`
    : "—";
  const displayNumber = revealed ? groupNumber(walletRaw) : masked;

  const copy = useCallback(async (value: string, key: string) => {
    if (!value || value === "—") return;
    try {
      await Clipboard.setStringAsync(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* ignore */
    }
  }, []);

  const onShare = useCallback(async () => {
    if (!walletRaw) return;
    try {
      await Share.share({
        message: t("walletPages.shareBody", { number: walletRaw }),
        title: t("walletPages.walletDetails"),
      });
    } catch {
      /* ignore */
    }
  }, [walletRaw, t]);

  return (
    <View style={[styles.root, { paddingTop: safeTop(insets.top, 8), paddingBottom: safeBottom(insets.bottom, 12) }]}>
      <View style={styles.header}>
        <NativeBackButton onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("walletPages.myCard")}</Text>
        <Pressable style={styles.iconBtn} onPress={() => void onShare()} hitSlop={8}>
          <AppIcon name="share" size="button" color={pal.fg} strokeVariant="ui" />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {me.loading && !me.wallet ? (
          <ActivityIndicator color={pal.fg} style={{ marginVertical: 40 }} />
        ) : (
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>{t("walletPages.walletNumber")}</Text>
            <Text style={styles.heroNumber}>{displayNumber}</Text>
            <Text style={styles.heroBal}>{formatSomLabel(me.balance)}</Text>
            {me.isFrozen ? (
              <View style={styles.frozenChip}>
                <AppIcon name="snow" size="inline" color={pal.fg} strokeVariant="ui" />
                <Text style={styles.frozenText}>{t("walletPages.frozen")}</Text>
              </View>
            ) : null}
          </View>
        )}

        <View style={styles.list}>
          <Row
            icon="card-outline"
            title={t("walletPages.cardInfo")}
            subtitle={t("walletPages.cardInfoSub")}
            trailing={
              <Pressable onPress={() => setRevealed((v) => !v)} hitSlop={8} style={styles.eyeBtn}>
                <Ionicons name={revealed ? "eye-off-outline" : "eye-outline"} size={18} color={pal.muted} />
              </Pressable>
            }
            onPress={() => setRevealed((v) => !v)}
          />
          <Divider />
          <Row
            icon="person-outline"
            title={t("walletPages.cardHolder")}
            subtitle={cardholder}
            onPress={() => void copy(cardholder, "holder")}
            trailing={
              <Ionicons
                name={copied === "holder" ? "checkmark" : "copy-outline"}
                size={16}
                color={copied === "holder" ? "#16A34A" : pal.muted}
              />
            }
          />
          <Divider />
          <Row
            icon="keypad-outline"
            title={t("walletPages.walletNumber")}
            subtitle={revealed ? groupNumber(walletRaw) : masked}
            onPress={() => void copy(walletRaw, "number")}
            trailing={
              <Ionicons
                name={copied === "number" ? "checkmark" : "copy-outline"}
                size={16}
                color={copied === "number" ? "#16A34A" : pal.muted}
              />
            }
          />
        </View>

        <View style={[styles.list, { marginTop: 12 }]}>
          <Row
            icon="share-social-outline"
            title={t("morph.share")}
            subtitle={t("walletPages.shareNumber")}
            onPress={() => void onShare()}
            chevron
          />
          <Divider />
          <Row
            icon="snow-outline"
            title={me.isFrozen ? t("walletPages.unfreezeCard") : t("walletPages.freezeCard")}
            subtitle={me.isFrozen ? t("walletPages.reactivate") : t("walletPages.alwaysUnfreeze")}
            onPress={() => navigation.navigate("WalletFreeze", { isFrozen: me.isFrozen })}
            chevron
          />
          <Divider />
          <Row
            icon="time-outline"
            title={t("walletPages.historyTitle")}
            subtitle={t("walletPages.historyInOut")}
            onPress={() => navigation.navigate("WalletTransactions")}
            chevron
          />
        </View>

        {me.error ? <Text style={styles.err}>{me.error}</Text> : null}
      </ScrollView>
    </View>
  );
}

function Divider() {
  const { styles } = useReqChrome();
  return <View style={styles.divider} />;
}

function Row({
  icon,
  title,
  subtitle,
  onPress,
  trailing,
  chevron,
}: {
  icon: IoniconName;
  title: string;
  subtitle: string;
  onPress?: () => void;
  trailing?: ReactNode;
  chevron?: boolean;
}) {
  const { pal, styles } = useReqChrome();
  return (
    <Pressable style={styles.row} onPress={onPress} disabled={!onPress}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={20} color={pal.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {trailing}
      {chevron ? <AppIcon name="chevron" size="chevron" color={pal.muted} strokeVariant="chevron" /> : null}
    </Pressable>
  );
}

function createReqStyles(pal: ShellTheme) {
  return StyleSheet.create({
  root: { flex: 1, backgroundColor: pal.bg, paddingHorizontal: scale(16) },
  header: { flexDirection: "row", alignItems: "center", marginBottom: verticalScale(12) },
  iconBtn: {
    width: scale(40),
    height: scale(40),
    borderRadius: moderateScale(20),
    backgroundColor: pal.card,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: fontSize(17),
    color: pal.fg,
  },
  scroll: { paddingBottom: verticalScale(28) },
  hero: {
    backgroundColor: pal.card,
    borderRadius: moderateScale(24),
    paddingVertical: verticalScale(28),
    paddingHorizontal: scale(20),
    alignItems: "center",
    marginBottom: verticalScale(16),
  },
  heroLabel: { fontSize: fontSize(12), fontWeight: "600", color: pal.muted, marginBottom: verticalScale(8) },
  heroNumber: {
    fontSize: fontSize(22),
    color: pal.fg,
    letterSpacing: 1.4,
    textAlign: "center",
  },
  heroBal: { marginTop: verticalScale(10), fontSize: fontSize(15), fontWeight: "700", color: pal.muted },
  frozenChip: {
    marginTop: verticalScale(12),
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
    backgroundColor: pal.iconTile,
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    borderRadius: 999,
  },
  frozenText: { fontSize: fontSize(12), fontWeight: "700", color: pal.fg },
  list: {
    backgroundColor: pal.card,
    borderRadius: moderateScale(22),
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(12),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(14),
  },
  rowIcon: {
    width: scale(42),
    height: scale(42),
    borderRadius: moderateScale(13),
    backgroundColor: pal.iconTile,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: fontSize(15), fontWeight: "700", color: pal.fg },
  rowSub: { marginTop: verticalScale(2), fontSize: fontSize(12), color: pal.muted },
  eyeBtn: {
    width: scale(36),
    height: scale(36),
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: pal.border,
    marginLeft: scale(68),
  },
  err: { marginTop: verticalScale(14), color: "#B91C1C", fontSize: fontSize(13), textAlign: "center" },
  });
}
