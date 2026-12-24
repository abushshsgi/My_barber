import { appFontBold } from "../../theme/app-font";
import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../../components/ui/DynamicAppIcon";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useMemo, useState } from "react";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeBackButton } from "../../components/ui/NativeBackButton";
import { safeBottom, safeTop } from "../../lib/safe-area";
import {
  MAX_QR_AMOUNT,
  MIN_QR_AMOUNT,
  payQr,
  resolveQrPay,
  type QrResolveResult,
} from "../../api/wallet";
import { useHideTabBar } from "../../hooks/useHideTabBar";
import { useWalletMe } from "../../hooks/useWallet";
import { formatSomAmount, formatSomLabel } from "../../lib/wallet-format";
import type { WalletStackParamList } from "../../navigation/WalletStack";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<WalletStackParamList, "WalletQrPay">;

type Phase = "intro" | "scan" | "pay";

/** QR to'lov — intro + scan + pay (rasmdagidek). */
export function WalletQrPayScreen({ navigation }: Props) {
  useHideTabBar();
  const insets = useSafeAreaInsets();
  const me = useWalletMe();
  const [phase, setPhase] = useState<Phase>("intro");
  const [code, setCode] = useState("");
  const [resolved, setResolved] = useState<QrResolveResult | null>(null);
  const [amount, setAmount] = useState("");
  const [resolving, setResolving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [torch, setTorch] = useState(false);
  const pal = useShellTheme();
  const styles = useMemo(
    () => createQrStyles(pal),
    [pal.bg, pal.fg, pal.muted, pal.card, pal.border, pal.iconTile, pal.onAccent],
  );

  const onResolve = useCallback(async (raw?: string) => {
    const trimmed = (raw ?? code).trim();
    if (trimmed.length < 8) {
      Alert.alert("Xato", "QR kodni kiriting yoki skanerlang.");
      return;
    }
    setResolving(true);
    try {
      const data = await resolveQrPay(trimmed);
      setResolved(data);
      setCode(trimmed);
      if (data.request && Number(data.request.amount) > 0) {
        setAmount(formatSomAmount(Math.round(Number(data.request.amount))));
      }
      setPhase("pay");
    } catch (e) {
      setResolved(null);
      Alert.alert("Xato", e instanceof Error ? e.message : "QR topilmadi");
    } finally {
      setResolving(false);
    }
  }, [code]);

  const onPay = async () => {
    if (!resolved || paying) return;
    const amt = Number(amount.replace(/\D/g, "")) || undefined;
    if (amt != null && (amt < MIN_QR_AMOUNT || amt > MAX_QR_AMOUNT)) {
      Alert.alert(
        "Xato",
        `Summa ${formatSomLabel(MIN_QR_AMOUNT)}–${formatSomLabel(MAX_QR_AMOUNT)}`,
      );
      return;
    }
    if (amt != null && amt > me.balance) {
      Alert.alert("Yetarli emas", "Balans yetarli emas.");
      return;
    }
    setPaying(true);
    try {
      const res = await payQr({ payload: resolved.payload, amount: amt });
      me.refresh();
      Alert.alert("To'landi", `${formatSomLabel(Number(res.amount))} → ${res.barber_name}`, [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert("Xato", e instanceof Error ? e.message : "To'lov amalga oshmadi");
    } finally {
      setPaying(false);
    }
  };

  if (phase === "intro") {
    return (
      <View style={[styles.root, { paddingTop: safeTop(insets.top, 8), paddingBottom: safeBottom(insets.bottom, 8) }]}>
        <View style={styles.introTop}>
          <NativeBackButton onPress={() => navigation.goBack()} />
          <View style={styles.toolPill}>
            <Pressable
              style={styles.toolBtn}
              onPress={() => Alert.alert("Yordam", "Sartarosh QR kodini skanerlang yoki kodni joylashtiring.")}
            >
              <AppIcon name="help" size="button" color={pal.fg} strokeVariant="ui" />
            </Pressable>
            <Pressable
              style={styles.toolBtn}
              onPress={() => {
                setPhase("scan");
                Alert.alert("Galereya", "Hozircha kodni qo'lda kiriting yoki joylashtiring.");
              }}
            >
              <AppIcon name="images" size="button" color={pal.fg} strokeVariant="ui" />
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => setTorch((v) => !v)}>
              <Ionicons name={torch ? "flash" : "flash-outline"} size={18} color={pal.fg} />
            </Pressable>
          </View>
        </View>

        <View style={styles.heroArt}>
          <View style={[styles.artBlock, styles.artBack]} />
          <View style={[styles.artBlock, styles.artMid]}>
            <View style={styles.artFrame} />
          </View>
          <View style={styles.artPhone}>
            <View style={styles.artPhoneScreen}>
              <AppIcon name="scan" size="emptyState" color={pal.fg} strokeVariant="ui" />
            </View>
          </View>
        </View>

        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>Tezroq to'lov?{"\n"}Ha, skanerlash!</Text>
          <Text style={styles.heroSub}>
            Sartarosh, do'st va oilaga QR orqali bir zumda to'lang
          </Text>
        </View>

        <Pressable style={styles.enableBtn} onPress={() => setPhase("scan")}>
          <Text style={styles.enableText}>QR skanerni yoqish</Text>
        </Pressable>

        <View style={[styles.sheet, { paddingBottom: safeBottom(insets.bottom, 0) }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>To'lash va yuborish</Text>
          <View style={styles.sheetRow}>
            <Pressable style={styles.sheetItem} onPress={() => setPhase("scan")}>
              <View style={[styles.sheetIcon, { backgroundColor: pal.iconTile }]}>
                <AppIcon name="qr" size="feature" color={pal.fg} strokeVariant="ui" />
              </View>
              <Text style={styles.sheetLabel}>Kod skaner</Text>
            </Pressable>
            <Pressable
              style={styles.sheetItem}
              onPress={() => navigation.navigate("WalletGift")}
            >
              <View style={[styles.sheetIcon, { backgroundColor: pal.iconTile }]}>
                <AppIcon name="wallet" size="feature" color={pal.fg} strokeVariant="ui" />
              </View>
              <Text style={styles.sheetLabel}>O'tkazma</Text>
            </Pressable>
            <Pressable
              style={styles.sheetItem}
              onPress={() => navigation.navigate("WalletGift")}
            >
              <View style={[styles.sheetIcon, { backgroundColor: pal.iconTile }]}>
                <AppIcon name="zap" size="feature" color={pal.fg} strokeVariant="ui" />
              </View>
              <Text style={styles.sheetLabel}>Tezkor</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  if (phase === "scan") {
    return (
      <View style={[styles.scanRoot, { paddingTop: safeTop(insets.top, 8), paddingBottom: safeBottom(insets.bottom, 24) }]}>
        <Pressable style={styles.closeBtn} onPress={() => setPhase("intro")}>
          <AppIcon name="close" size="button" color={pal.fg} strokeVariant="ui" />
        </Pressable>

        <View style={styles.scanCenter}>
          <View style={styles.scanFrameOuter}>
            <View style={[styles.corner, styles.cTL]} />
            <View style={[styles.corner, styles.cTR]} />
            <View style={[styles.corner, styles.cBL]} />
            <View style={[styles.corner, styles.cBR]} />
            <View style={styles.scanFrameInner}>
              <AppIcon name="qr" size={72} color={pal.fg} strokeVariant="ui" />
            </View>
          </View>
        </View>

        <Text style={styles.scanTitle}>QR skaner</Text>
        <Text style={styles.scanSub}>To'lov uchun istalgan QR kodni skanerlang</Text>

        <View style={styles.manualBox}>
          <TextInput
            style={styles.manualInput}
            placeholder="yoki kodni joylashtiring…"
            placeholderTextColor={pal.muted}
            autoCapitalize="none"
            autoCorrect={false}
            value={code}
            onChangeText={setCode}
          />
          <Pressable
            style={[styles.manualGo, resolving && { opacity: 0.5 }]}
            disabled={resolving}
            onPress={() => void onResolve()}
          >
            {resolving ? (
              <ActivityIndicator color={pal.onAccent} />
            ) : (
              <AppIcon name="forward" size="button" color={pal.onAccent} strokeVariant="ui" />
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: safeTop(insets.top, 8), paddingBottom: safeBottom(insets.bottom, 16) }]}>
      <View style={styles.payHeader}>
        <NativeBackButton onPress={() => setPhase("scan")} />
        <Text style={styles.payHeaderTitle}>To'lovni tasdiqlash</Text>
        <View style={{ width: scale(40) }} />
      </View>

      <LinearGradient colors={["#111827", "#111111"]} style={styles.payCard}>
        <Text style={styles.payTo}>Kimga</Text>
        <Text style={styles.payName}>{resolved?.barber.full_name || "—"}</Text>
        <Text style={styles.payBal}>Balans: {formatSomLabel(me.balance)}</Text>
      </LinearGradient>

      <Text style={styles.amtLabel}>Summa</Text>
      <TextInput
        style={styles.amtInput}
        keyboardType="number-pad"
        value={amount}
        onChangeText={(t) => setAmount(t.replace(/[^\d]/g, ""))}
        placeholder="0"
        placeholderTextColor={pal.muted}
      />

      <Pressable
        style={[styles.enableBtn, paying && { opacity: 0.5 }]}
        disabled={paying}
        onPress={() => void onPay()}
      >
        {paying ? (
          <ActivityIndicator color={pal.onAccent} />
        ) : (
          <Text style={styles.enableText}>To'lash</Text>
        )}
      </Pressable>
    </View>
  );
}

function createQrStyles(pal: ShellTheme) {
  return StyleSheet.create({
  root: { flex: 1, backgroundColor: pal.bg, paddingHorizontal: scale(20) },
  introTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: verticalScale(8),
  },
  backPlain: {
    width: scale(40),
    height: scale(40),
    alignItems: "center",
    justifyContent: "center",
  },
  toolPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: pal.iconTile,
    borderRadius: 999,
    paddingHorizontal: scale(4),
    paddingVertical: verticalScale(4),
    gap: moderateScale(2),
  },
  toolBtn: {
    width: scale(36),
    height: scale(36),
    borderRadius: moderateScale(18),
    alignItems: "center",
    justifyContent: "center",
  },
  heroArt: {
    height: verticalScale(200),
    alignItems: "center",
    justifyContent: "center",
    marginTop: verticalScale(12),
    marginBottom: verticalScale(8),
  },
  artBlock: {
    position: "absolute",
    borderRadius: moderateScale(18),
  },
  artBack: {
    width: scale(110),
    height: scale(110),
    backgroundColor: "#E5E5E5",
    right: scale(48),
    top: verticalScale(28),
  },
  artMid: {
    width: scale(100),
    height: verticalScale(130),
    backgroundColor: "#D4D4D4",
    left: scale(56),
    top: verticalScale(36),
    alignItems: "center",
    justifyContent: "center",
  },
  artFrame: {
    width: scale(48),
    height: scale(48),
    borderWidth: 3,
    borderColor: "#111111",
    borderRadius: moderateScale(8),
  },
  artPhone: {
    width: scale(120),
    height: verticalScale(160),
    borderRadius: moderateScale(22),
    backgroundColor: "#FFFFFF",
    borderWidth: 6,
    borderColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: verticalScale(6) },
    elevation: 4,
  },
  artPhoneScreen: {
    width: scale(88),
    height: verticalScale(120),
    borderRadius: moderateScale(12),
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  heroCopy: {
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: scale(8),
  },
  heroTitle: {
    textAlign: "center",
    alignSelf: "center",
    fontSize: fontSize(28),
    color: pal.fg,
    letterSpacing: -0.6,
    lineHeight: fontSize(34),
    marginTop: verticalScale(8),
  },
  heroSub: {
    textAlign: "center",
    alignSelf: "center",
    marginTop: verticalScale(10),
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: pal.muted,
    paddingHorizontal: scale(12),
  },
  enableBtn: {
    marginTop: verticalScale(22),
    alignSelf: "center",
    minWidth: scale(200),
    height: verticalScale(52),
    paddingHorizontal: scale(28),
    borderRadius: 999,
    backgroundColor: pal.fg,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: verticalScale(6) },
    elevation: 5,
  },
  enableText: { color: pal.onAccent, fontSize: fontSize(15), fontWeight: "700" },
  sheet: {
    marginTop: "auto",
    marginHorizontal: -scale(20),
    backgroundColor: pal.card,
    borderTopLeftRadius: moderateScale(28),
    borderTopRightRadius: moderateScale(28),
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(10),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: pal.border,
  },
  handle: {
    alignSelf: "center",
    width: scale(40),
    height: verticalScale(4),
    borderRadius: moderateScale(2),
    backgroundColor: pal.border,
    marginBottom: verticalScale(14),
  },
  sheetTitle: { fontSize: fontSize(17), color: pal.fg, marginBottom: verticalScale(16) },
  sheetRow: { flexDirection: "row", justifyContent: "space-between", paddingBottom: verticalScale(8) },
  sheetItem: { width: "30%", alignItems: "center", gap: moderateScale(8) },
  sheetIcon: {
    width: scale(64),
    height: scale(64),
    borderRadius: moderateScale(20),
    alignItems: "center",
    justifyContent: "center",
  },
  sheetLabel: { fontSize: fontSize(12), fontWeight: "600", color: pal.muted, textAlign: "center" },

  scanRoot: { flex: 1, backgroundColor: pal.bg, paddingHorizontal: scale(20) },
  closeBtn: {
    width: scale(40),
    height: scale(40),
    borderRadius: moderateScale(20),
    backgroundColor: pal.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: pal.border,
    alignItems: "center",
    justifyContent: "center",
  },
  scanCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  scanFrameOuter: {
    width: scale(260),
    height: scale(260),
    borderRadius: moderateScale(28),
    backgroundColor: pal.iconTile,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: pal.border,
    alignItems: "center",
    justifyContent: "center",
  },
  scanFrameInner: {
    width: scale(180),
    height: scale(180),
    borderRadius: moderateScale(20),
    backgroundColor: pal.card,
    alignItems: "center",
    justifyContent: "center",
  },
  corner: {
    position: "absolute",
    width: scale(36),
    height: scale(36),
    borderColor: "#22C55E",
  },
  cTL: { top: verticalScale(14), left: scale(14), borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: moderateScale(10) },
  cTR: { top: verticalScale(14), right: scale(14), borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: moderateScale(10) },
  cBL: { bottom: verticalScale(14), left: scale(14), borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: moderateScale(10) },
  cBR: { bottom: verticalScale(14), right: scale(14), borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: moderateScale(10) },
  scanTitle: {
    textAlign: "center",
    alignSelf: "center",
    color: pal.fg,
    fontSize: fontSize(28),
    letterSpacing: -0.4,
  },
  scanSub: {
    textAlign: "center",
    alignSelf: "center",
    color: pal.muted,
    fontSize: fontSize(14),
    marginTop: verticalScale(8),
    marginBottom: verticalScale(20),
    paddingHorizontal: scale(12),
  },
  manualBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(10),
    backgroundColor: pal.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: pal.border,
    borderRadius: moderateScale(16),
    paddingLeft: scale(14),
    paddingRight: scale(6),
    paddingVertical: verticalScale(6),
  },
  manualInput: { flex: 1, color: pal.fg, fontSize: fontSize(14), paddingVertical: verticalScale(10) },
  manualGo: {
    width: scale(44),
    height: scale(44),
    borderRadius: moderateScale(14),
    backgroundColor: pal.fg,
    alignItems: "center",
    justifyContent: "center",
  },

  payHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: verticalScale(20),
  },
  payHeaderTitle: { flex: 1, textAlign: "center", fontSize: fontSize(17), color: pal.fg },
  payCard: {
    borderRadius: moderateScale(24),
    padding: moderateScale(22),
    marginBottom: verticalScale(28),
  },
  payTo: { color: "rgba(255,255,255,0.55)", fontSize: fontSize(12), fontWeight: "600" },
  payName: {...appFontBold, marginTop: verticalScale(6), color: "#FFF", fontSize: fontSize(22) },
  payBal: { marginTop: verticalScale(10), color: "rgba(255,255,255,0.65)", fontSize: fontSize(13) },
  amtLabel: { textAlign: "center", color: pal.muted, fontSize: fontSize(13), marginBottom: verticalScale(8) },
  amtInput: {
    textAlign: "center",
    fontSize: fontSize(44),
    color: pal.fg,
    letterSpacing: -1,
    marginBottom: verticalScale(24),
  },
  });
}
