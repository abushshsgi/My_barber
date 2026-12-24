import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../../components/ui/DynamicAppIcon";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeBackButton } from "../../components/ui/NativeBackButton";
import { safeBottom, safeTop } from "../../lib/safe-area";
import { MAX_GIFT_AMOUNT, MIN_GIFT_AMOUNT, parseWalletBalance, sendGift } from "../../api/wallet";
import { useAuth } from "../../auth/AuthContext";
import { useHideTabBar } from "../../hooks/useHideTabBar";
import { useGiftDesigns, useWalletMe } from "../../hooks/useWallet";
import { maskWalletDisplay, rememberRecipientSent } from "../../lib/recipient-history";
import { designColorsById, formatSomAmount, formatSomLabel } from "../../lib/wallet-format";
import type { WalletStackParamList } from "../../navigation/WalletStack";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<WalletStackParamList, "WalletGiftAmount">;

const PRESETS = [50_000, 100_000, 200_000, 500_000, 1_000_000] as const;
const AVATAR = ["#111111", "#737373", "#A3A3A3", "#D4D4D4", "#525252", "#E5E5E5"];
const CARD_W = Math.min(Dimensions.get("window").width * 0.72, 280);
const CARD_GAP = 14;
const SIDE_PAD = (Dimensions.get("window").width - CARD_W) / 2;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase();
  }
  return (name.charAt(0) || "?").toUpperCase();
}

function avatarTone(id: number): string {
  return AVATAR[Math.abs(id) % AVATAR.length]!;
}

/** 2-qadam: summa + gift card carousel → yuborish. */
export function WalletGiftAmountScreen({ navigation, route }: Props) {
  useHideTabBar();
  const pal = useShellTheme();
  const styles = useMemo(
    () => createAmountStyles(pal),
    [pal.bg, pal.fg, pal.muted, pal.card, pal.border, pal.onAccent],
  );
  const insets = useSafeAreaInsets();
  const { recipientUserId, recipientName, recipientWallet } = route.params;
  const { user } = useAuth();
  const me = useWalletMe();
  const { designs, loading: designsLoading } = useGiftDesigns();
  const walletMasked = maskWalletDisplay(recipientWallet);

  const [digits, setDigits] = useState("100000");
  const [designId, setDesignId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const carouselRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (designs.length && designId && !designs.find((d) => d.id === designId)) {
      setDesignId(null);
    }
  }, [designs, designId]);

  const design = designs.find((d) => d.id === designId);
  const fee = design ? parseWalletBalance(design.fee) : 0;

  const amount = useMemo(() => {
    const n = Number(digits.replace(/\D/g, "")) || 0;
    return Math.min(n, MAX_GIFT_AMOUNT);
  }, [digits]);

  const total = amount + fee;
  const valid = amount >= MIN_GIFT_AMOUNT && amount <= MAX_GIFT_AMOUNT;
  const canSend = !!designId && valid && !sending;

  const onAmountChange = (t: string) => {
    const raw = t.replace(/\D/g, "");
    if (!raw) {
      setDigits("");
      return;
    }
    const n = Number(raw) || 0;
    setDigits(String(Math.min(n, MAX_GIFT_AMOUNT)));
  };

  const onCarouselScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (CARD_W + CARD_GAP));
    const d = designs[idx];
    if (d && d.id !== designId) setDesignId(d.id);
  };

  const selectDesign = (id: string, index: number) => {
    setDesignId(id);
    carouselRef.current?.scrollTo({
      x: index * (CARD_W + CARD_GAP),
      animated: true,
    });
  };

  const onSend = async () => {
    if (!designId) {
      Alert.alert("Diqqat", "Sovg'a kartasini tanlang.");
      return;
    }
    if (!valid) {
      Alert.alert(
        "Summa",
        `${formatSomLabel(MIN_GIFT_AMOUNT)} — ${formatSomLabel(MAX_GIFT_AMOUNT)}`,
      );
      return;
    }
    if (total > me.balance) {
      Alert.alert("Yetarli emas", "Balans yetarli emas.");
      return;
    }
    setSending(true);
    try {
      await sendGift({
        design_id: designId,
        gift_amount: amount,
        message: "",
        recipient_user_id: recipientUserId,
      });
      if (user?.id) {
        await rememberRecipientSent(user.id, {
          userId: recipientUserId,
          fullName: recipientName,
          walletMasked,
        });
      }
      me.refresh();
      Alert.alert("Yuborildi", `${formatSomLabel(amount)} sovg'a yuborildi.`, [
        { text: "OK", onPress: () => navigation.navigate("WalletHome") },
      ]);
    } catch (e) {
      Alert.alert("Xato", e instanceof Error ? e.message : "Yuborilmadi");
    } finally {
      setSending(false);
    }
  };

  return (
    <LinearGradient
      colors={[pal.iconTile, pal.bg, pal.card]}
      locations={[0, 0.35, 1]}
      style={styles.root}
    >
      <View style={[styles.safe, { paddingTop: safeTop(insets.top, 6), paddingBottom: safeBottom(insets.bottom, 12) }]}>
        <View style={styles.header}>
          <NativeBackButton onPress={() => navigation.goBack()} />
          <Text style={styles.headerTitle}>Pul yuborish</Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          <View style={styles.recipientCard}>
            <View style={[styles.avatar, { backgroundColor: avatarTone(recipientUserId) }]}>
              <Text style={styles.avatarText}>{initials(recipientName)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.toLabel}>Kimga</Text>
              <Text style={styles.toName} numberOfLines={1}>
                {recipientName}
              </Text>
              <Text style={styles.toMeta} numberOfLines={1}>
                {walletMasked}
              </Text>
            </View>
          </View>

          <Text style={styles.enterLabel}>Summani kiriting</Text>
          <View style={styles.amountBlock}>
            <TextInput
              style={styles.amountInput}
              keyboardType="number-pad"
              value={digits ? formatSomAmount(amount) : ""}
              onChangeText={onAmountChange}
              placeholder="0"
              placeholderTextColor="#D1D5DB"
              selectionColor={pal.fg}
            />
            <Text style={styles.som}>so'm</Text>
          </View>
          <Text style={styles.balanceHint}>
            Balans: {formatSomLabel(me.balance)}
            {design ? ` · Dizayn ${formatSomLabel(fee)}` : ""}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presets}
          >
            {PRESETS.map((p) => (
              <Pressable
                key={p}
                style={[styles.preset, amount === p && styles.presetOn]}
                onPress={() => setDigits(String(p))}
              >
                <Text style={[styles.presetText, amount === p && styles.presetTextOn]}>
                  {formatSomAmount(p)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.giftTitle}>Sovg'a kartasi</Text>
          <Text style={styles.giftHint}>Kartani tanlang — keyin yuborish ochiladi</Text>

          {designsLoading ? (
            <ActivityIndicator style={{ marginTop: 24 }} color={pal.fg} />
          ) : (
            <ScrollView
              ref={carouselRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={CARD_W + CARD_GAP}
              snapToAlignment="start"
              contentContainerStyle={styles.carousel}
              onMomentumScrollEnd={onCarouselScroll}
              onScrollEndDrag={onCarouselScroll}
            >
              {designs.map((d, idx) => {
                const c = designColorsById(d.id);
                const on = d.id === designId;
                const dFee = parseWalletBalance(d.fee);
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => selectDesign(d.id, idx)}
                    style={[styles.giftCardWrap, on && styles.giftCardWrapOn]}
                  >
                    <LinearGradient
                      colors={[c.from, c.to]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.giftCard}
                    >
                      {on ? (
                        <View style={styles.giftCheck}>
                          <AppIcon name="check" size="inline" color="#0A0A0A" strokeVariant="ui" />
                        </View>
                      ) : null}
                      <View style={styles.giftTop}>
                        <AppIcon name="gift" size="button" color={c.accent} strokeVariant="ui" />
                        <Text style={[styles.giftBrand, { color: c.accent }]}>Mysaloon</Text>
                      </View>
                      <Text style={[styles.giftName, { color: c.accent }]} numberOfLines={2}>
                        {(d.name_uz || d.name).toUpperCase()}
                      </Text>
                      <Text style={[styles.giftFee, { color: c.accent }]}>
                        Dizayn · {formatSomLabel(dFee)}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </ScrollView>

        {designId ? (
          <Pressable
            style={[styles.sendBtn, !canSend && styles.sendBtnOff]}
            disabled={!canSend}
            onPress={() => void onSend()}
          >
            {sending ? (
              <ActivityIndicator color={pal.onAccent} />
            ) : (
              <Text style={styles.sendText}>Yuborish · {formatSomLabel(total)}</Text>
            )}
          </Pressable>
        ) : null}
      </View>
    </LinearGradient>
  );
}

function createAmountStyles(pal: ShellTheme) {
  return StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: verticalScale(10),
    paddingHorizontal: scale(16),
  },
  backBtn: {
    width: scale(36),
    height: scale(36),
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: fontSize(20),
    color: pal.fg,
    letterSpacing: -0.3,
  },
  scroll: { paddingBottom: verticalScale(20) },
  recipientCard: {
    marginHorizontal: scale(16),
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(12),
    backgroundColor: pal.card,
    borderRadius: moderateScale(18),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(14),
    shadowColor: "#111111",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: verticalScale(6) },
    elevation: 3,
  },
  avatar: {
    width: scale(48),
    height: scale(48),
    borderRadius: moderateScale(24),
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: fontSize(15), color: "#FFF" },
  toLabel: { fontSize: fontSize(11), fontWeight: "600", color: pal.muted, letterSpacing: 0.4 },
  toName: { marginTop: verticalScale(2), fontSize: fontSize(16), fontWeight: "700", color: pal.fg },
  toMeta: { marginTop: verticalScale(2), fontSize: fontSize(12), color: pal.muted },
  enterLabel: {
    marginTop: verticalScale(32),
    textAlign: "center",
    fontSize: fontSize(13),
    fontWeight: "500",
    color: pal.muted,
  },
  amountBlock: {
    marginTop: verticalScale(10),
    alignItems: "center",
    justifyContent: "center",
  },
  amountInput: {
    width: "100%",
    fontSize: fontSize(52),
    color: pal.fg,
    letterSpacing: -1.6,
    textAlign: "center",
    padding: 0,
    includeFontPadding: false,
  },
  som: {
    marginTop: verticalScale(4),
    fontSize: fontSize(16),
    fontWeight: "700",
    color: pal.muted,
  },
  balanceHint: {
    marginTop: verticalScale(8),
    textAlign: "center",
    fontSize: fontSize(12),
    color: pal.muted,
  },
  presets: {
    gap: moderateScale(8),
    paddingVertical: verticalScale(18),
    paddingHorizontal: scale(16),
  },
  preset: {
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(10),
    borderRadius: 999,
    backgroundColor: pal.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: pal.border,
  },
  presetOn: {
    backgroundColor: pal.fg,
    borderColor: pal.fg,
  },
  presetText: { fontSize: fontSize(13), fontWeight: "700", color: pal.fg },
  presetTextOn: { color: pal.onAccent },
  giftTitle: {
    marginTop: verticalScale(4),
    marginHorizontal: scale(16),
    fontSize: fontSize(17),
    color: pal.fg,
  },
  giftHint: {
    marginTop: verticalScale(4),
    marginBottom: verticalScale(14),
    marginHorizontal: scale(16),
    fontSize: fontSize(13),
    color: pal.muted,
  },
  carousel: {
    paddingHorizontal: SIDE_PAD,
    gap: CARD_GAP,
    paddingBottom: verticalScale(8),
  },
  giftCardWrap: {
    width: CARD_W,
    borderRadius: moderateScale(24),
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  giftCardWrapOn: {
    opacity: 1,
    transform: [{ scale: 1 }],
  },
  giftCard: {
    height: verticalScale(168),
    borderRadius: moderateScale(24),
    padding: moderateScale(18),
    justifyContent: "space-between",
    overflow: "hidden",
  },
  giftCheck: {
    position: "absolute",
    top: verticalScale(14),
    right: scale(14),
    width: scale(26),
    height: scale(26),
    borderRadius: moderateScale(13),
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
  },
  giftTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  giftBrand: { fontSize: fontSize(13), fontWeight: "700" },
  giftName: {
    fontSize: fontSize(20),
    letterSpacing: -0.4,
  },
  giftFee: {
    fontSize: fontSize(12),
    fontWeight: "600",
    opacity: 0.8,
  },
  sendBtn: {
    marginTop: verticalScale(8),
    marginHorizontal: scale(16),
    height: verticalScale(54),
    borderRadius: moderateScale(27),
    backgroundColor: pal.fg,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnOff: { opacity: 0.35 },
  sendText: { color: pal.onAccent, fontSize: fontSize(16), fontWeight: "700" },
  });
}
