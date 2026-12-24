import { appFontBold } from "../../theme/app-font";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { safeBottom, safeTop } from "../../lib/safe-area";
import { setWalletFreeze } from "../../api/wallet";
import { useHideTabBar } from "../../hooks/useHideTabBar";
import { useWalletMe } from "../../hooks/useWallet";
import type { WalletStackParamList } from "../../navigation/WalletStack";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<WalletStackParamList, "WalletFreeze">;

const OPEN_MS = 480;
const CLOSE_MS = 280;
const USE_NATIVE = Platform.OS !== "web";

/** Pastdan 480ms sheet — 1 click muzlatish / ochish. Intent route paramda qotadi (miltiltmasin). */
export function WalletFreezeScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const styles = useMemo(
    () => createFreezeStyles(pal),
    [pal.fg, pal.muted, pal.card, pal.iconTile, pal.onAccent, pal.border],
  );
  useHideTabBar();
  const insets = useSafeAreaInsets();
  const me = useWalletMe();
  /** Bosish paytidagi holat — fetch kelib UI ni almashtirmasin. */
  const [frozen] = useState(() => Boolean(route.params?.isFrozen ?? false));
  const [busy, setBusy] = useState(false);
  const [statusLabel, setStatusLabel] = useState<"idle" | "freeze" | "unfreeze">("idle");
  const busyRef = useRef(false);
  const closingRef = useRef(false);
  const backdrop = useRef(new Animated.Value(0)).current;
  const sheetY = useRef(new Animated.Value(520)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 1,
        duration: OPEN_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(sheetY, {
        toValue: 0,
        duration: OPEN_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [backdrop, sheetY]);

  const animateClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 0,
        duration: CLOSE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(sheetY, {
        toValue: 520,
        duration: CLOSE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start(() => {
      if (navigation.canGoBack()) navigation.goBack();
    });
  };

  const close = () => {
    if (busyRef.current) return;
    animateClose();
  };

  const run = async () => {
    if (busyRef.current || closingRef.current) return;
    const action = frozen ? "unfreeze" : "freeze";
    busyRef.current = true;
    setBusy(true);
    setStatusLabel(action);
    try {
      await setWalletFreeze(
        action,
        action === "freeze" ? "Mobil ilovadan muzlatildi" : "Mobil ilovadan ochildi",
      );
      me.refresh();
      animateClose();
    } catch (e) {
      busyRef.current = false;
      closingRef.current = false;
      setBusy(false);
      setStatusLabel("idle");
      Alert.alert(t("common.error"), e instanceof Error ? e.message : t("walletPages.actionFailed"));
    }
  };

  const primaryTitle = frozen ? t("walletPages.unfreeze") : t("walletPages.freeze");
  const loadingTitle = statusLabel === "unfreeze" ? t("walletPages.unfreezing") : t("walletPages.freezing");

  return (
    <View style={styles.root}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.backdrop,
          {
            opacity: backdrop.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 0.5],
            }),
          },
        ]}
      />

      {/* Faqat sheet ustidagi bo'sh joy — tugmalarni yopmaydi */}
      <Pressable style={styles.dismissZone} onPress={close} accessibilityLabel={t("chat.errorDismissA11y")} />

      <Animated.View
        style={[
          styles.sheet,
          {
            paddingBottom: safeBottom(insets.bottom, 8),
            transform: [{ translateY: sheetY }],
          },
        ]}
      >
        <View style={styles.handle} />
        <Text style={styles.title}>{frozen ? t("walletPages.unfreezeAsk") : t("walletPages.freezeAsk")}</Text>
        <Text style={styles.desc}>
          {frozen ? t("walletPages.unfreezeBody") : t("walletPages.freezeBody")}
        </Text>

        <Pressable
          style={[styles.primary, busy && styles.disabled]}
          disabled={busy}
          onPress={() => void run()}
          accessibilityRole="button"
        >
          {busy ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={pal.onAccent} size="small" />
              <Text style={styles.primaryText}>{loadingTitle}</Text>
            </View>
          ) : (
            <Text style={styles.primaryText}>{primaryTitle}</Text>
          )}
        </Pressable>

        <Pressable
          style={[styles.secondary, busy && styles.disabled]}
          disabled={busy}
          onPress={close}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>{t("common.cancel")}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function createFreezeStyles(pal: ShellTheme) {
  return StyleSheet.create({
    root: { flex: 1, justifyContent: "flex-end" },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "#000",
    },
    dismissZone: {
      ...StyleSheet.absoluteFill,
      bottom: verticalScale(280),
    },
    sheet: {
      backgroundColor: pal.card,
      borderTopLeftRadius: moderateScale(28),
      borderTopRightRadius: moderateScale(28),
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(10),
      zIndex: 20,
    },
    handle: {
      alignSelf: "center",
      width: scale(40),
      height: verticalScale(4),
      borderRadius: moderateScale(2),
      backgroundColor: pal.border,
      marginBottom: verticalScale(18),
    },
    title: {
      fontSize: fontSize(22),
      color: pal.fg,
      letterSpacing: -0.4,
      marginBottom: verticalScale(10),
    },
    desc: {
      fontSize: fontSize(14),
      lineHeight: fontSize(21),
      color: pal.muted,
      marginBottom: verticalScale(22),
    },
    primary: {
      backgroundColor: pal.fg,
      borderRadius: moderateScale(16),
      paddingVertical: verticalScale(16),
      alignItems: "center",
      marginBottom: verticalScale(10),
      minHeight: verticalScale(54),
      justifyContent: "center",
    },
    loadingRow: { flexDirection: "row", alignItems: "center", gap: moderateScale(10) },
    primaryText: {...appFontBold, color: pal.onAccent, fontSize: fontSize(16) },
    secondary: {
      backgroundColor: pal.iconTile,
      borderRadius: moderateScale(16),
      paddingVertical: verticalScale(16),
      alignItems: "center",
      minHeight: verticalScale(54),
      justifyContent: "center",
    },
    secondaryText: { color: pal.fg, fontSize: fontSize(16), fontWeight: "700" },
    disabled: { opacity: 0.7 },
  });
}
