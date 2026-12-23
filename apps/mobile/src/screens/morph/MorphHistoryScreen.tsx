import { appFontBold } from "../../theme/app-font";
import { AppIcon } from "../../components/ui/AppIcon";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, { FadeInUp, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { safeTop } from "../../lib/safe-area";
import {
  deleteMorphAiGenerationById,
  fetchMorphAiFavoriteGenerations,
  fetchMorphAiGenerations,
  formatMorphUserError,
  setMorphAiGenerationFavorite,
  type MorphAiGeneration,
} from "../../api/ai";
import { NativeBackButton, NativeBackSpacer } from "../../components/ui/NativeBackButton";
import { MorphHistoryLookDetail } from "./MorphHistoryLookDetail";
import { PressableFeedback } from "../../components/ui/PressableFeedback";
import {
  readMorphGenerationsCache,
  writeMorphGenerationsCache,
} from "../../lib/morph-generations-cache";
import { normalizeMorphGenerations, morphGenerationThumbUri } from "../../lib/morph-generations-list";
import { prefetchMorphGenerationThumbs } from "../../lib/morph-generations-prefetch";
import { subscribeNetwork } from "../../lib/network-status";
import { useHideTabBar } from "../../hooks/useHideTabBar";
import { shareMorphLook } from "../../lib/morph-share";
import type { MorphStackParamList } from "../../navigation/MorphStack";
import { appFontSemibold } from "../../theme/app-font";
import { typographyStyle } from "../../theme/typography";
import { scaleFont } from "../../theme/layout";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<MorphStackParamList, "MorphHistory">;

async function downloadImage(url: string, title: string): Promise<void> {
  const safeName = `${(title || "morph-look").replace(/[^\w\-]+/g, "_").slice(0, 40)}.jpg`;

  if (Platform.OS === "web" && typeof document !== "undefined") {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = safeName;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
      return;
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
  }

  await Share.share({
    url,
    message: `${title} — Morf AI`,
    title: safeName,
  });
}

export function MorphHistoryScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  useHideTabBar();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const fs = (n: number) => scaleFont(n, width);
  const focusId = route.params?.generationId;

  const [items, setItems] = useState<MorphAiGeneration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MorphAiGeneration | null>(null);
  const [busyAction, setBusyAction] = useState<"share" | "download" | "delete" | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const reducedMotion = useReducedMotion();

  const load = useCallback(async () => {
    if (!favoritesOnly) {
      const cached = await readMorphGenerationsCache();
      if (cached?.items.length) {
        setItems(normalizeMorphGenerations(cached.items));
      }
    }
    setLoading(true);
    setError(null);
    try {
      const rows = favoritesOnly
        ? await fetchMorphAiFavoriteGenerations()
        : await fetchMorphAiGenerations();
      const normalized = normalizeMorphGenerations(rows);
      setItems(normalized);
      if (!favoritesOnly) {
        await writeMorphGenerationsCache(normalized);
        void prefetchMorphGenerationThumbs(normalized, { limit: 12, width: 420 });
      }
      if (focusId != null) {
        const hit = rows.find((r) => r.id === focusId) ?? null;
        setSelected(hit);
      }
    } catch (err) {
      setError(formatMorphUserError(err instanceof Error ? err.message : "", t("morph.historyLoadFail")));
    } finally {
      setLoading(false);
    }
  }, [focusId, favoritesOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const skipFocusRefresh = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (skipFocusRefresh.current) {
        skipFocusRefresh.current = false;
        return;
      }
      void load();
    }, [load]),
  );

  useEffect(() => {
    return subscribeNetwork((online) => {
      if (online && error) void load();
    });
  }, [error, load]);

  const closeDetail = useCallback(() => {
    setSelected(null);
    setBusyAction(null);
  }, []);

  const onShare = useCallback(async () => {
    if (!selected) return;
    const image = selected.after_url || selected.before_url;
    if (!image) return;
    setBusyAction("share");
    try {
      await shareMorphLook({
        styleId: selected.style_id || String(selected.id),
        title: selected.title || "Morf AI look",
        previewImage: image,
      });
    } catch (err) {
      Alert.alert("Ulashib bo‘lmadi", err instanceof Error ? err.message : "Xato");
    } finally {
      setBusyAction(null);
    }
  }, [selected]);

  const onToggleFavorite = useCallback(async () => {
    if (!selected) return;
    try {
      const next = !selected.is_favorite;
      const updated = await setMorphAiGenerationFavorite(selected.id, next);
      setSelected(updated);
      setItems((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
    } catch (err) {
      Alert.alert("Xato", err instanceof Error ? err.message : "Saqlab bo‘lmadi");
    }
  }, [selected]);

  const onDelete = useCallback(async () => {
    if (!selected) return;
    Alert.alert("O‘chirish", "Bu look butunlay o‘chirilsinmi?", [
      { text: "Bekor", style: "cancel" },
      {
        text: "O‘chirish",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusyAction("delete");
            try {
              await deleteMorphAiGenerationById(selected.id);
              setItems((prev) => prev.filter((row) => row.id !== selected.id));
              closeDetail();
            } catch (err) {
              Alert.alert("Xato", err instanceof Error ? err.message : "O‘chirib bo‘lmadi");
            } finally {
              setBusyAction(null);
            }
          })();
        },
      },
    ]);
  }, [selected, closeDetail]);

  const onDownload = useCallback(async () => {
    const url = selected?.after_url || selected?.before_url;
    if (!url || !selected) return;
    setBusyAction("download");
    try {
      await downloadImage(url, selected.title || "morph-look");
    } catch (err) {
      Alert.alert("Yuklab bo‘lmadi", err instanceof Error ? err.message : "Xato");
    } finally {
      setBusyAction(null);
    }
  }, [selected]);

  const colW = (width - scale(20) * 2 - scale(12)) / 2;

  if (selected) {
    return (
      <MorphHistoryLookDetail
        item={selected}
        busyAction={busyAction}
        onClose={closeDetail}
        onDownload={() => void onDownload()}
        onShare={() => void onShare()}
        onToggleFavorite={() => void onToggleFavorite()}
        onDelete={() => void onDelete()}
      />
    );
  }

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      <View style={[styles.topBar, { paddingTop: safeTop(insets.top, 0) }]}>
        <NativeBackButton
          onPress={() => {
            const routes = navigation.getState?.()?.routes;
            if (routes && routes.length > 1) {
              navigation.goBack();
            } else {
              navigation.navigate("MorphCapture");
            }
          }}
        />
        <View style={styles.topCenter}>
            <Text style={styles.topTitle}>{t("morph.history")}</Text>
          <Text style={styles.topSub}>
            {loading ? "…" : `${items.length} ta look`}
          </Text>
        </View>
        <NativeBackSpacer />
      </View>

      <View style={styles.filterRow}>
        <Pressable
          style={[styles.filterChip, !favoritesOnly && styles.filterChipActive]}
          onPress={() => setFavoritesOnly(false)}
        >
          <Text style={[styles.filterChipText, !favoritesOnly && styles.filterChipTextActive]}>
            Hammasi
          </Text>
        </Pressable>
        <Pressable
          style={[styles.filterChip, favoritesOnly && styles.filterChipActive]}
          onPress={() => setFavoritesOnly(true)}
        >
          <AppIcon name="heart" size="inline" color={favoritesOnly ? "#FFF" : "#111"} strokeVariant="ui" />
          <Text style={[styles.filterChipText, favoritesOnly && styles.filterChipTextActive]}>
            Sevimlilar
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#111111" />
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.err}>{error}</Text>
          <Pressable style={styles.retry} onPress={() => void load()}>
            <Text style={styles.retryText}>Qayta</Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <View style={styles.emptyIcon}>
            <AppIcon name="images" size="feature" color="#A3A3A3" strokeVariant="ui" />
          </View>
          <Text style={styles.emptyTitle}>{t("morph.noTryOn")}</Text>
          <Text style={styles.emptySub}>
            Yangi look yarating — bu yerda saqlanadi.
          </Text>
          <Pressable
            style={styles.retry}
            onPress={() => navigation.navigate("MorphCapture")}
          >
            <Text style={styles.retryText}>Boshlash</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          refreshing={loading}
          onRefresh={() => void load()}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews
          renderItem={({ item, index }) => (
            <Animated.View
              entering={
                reducedMotion
                  ? undefined
                  : FadeInUp.duration(220).delay(Math.min(index, 12) * 40)
              }
            >
            <PressableFeedback
              style={[styles.card, { width: colW }]}
              onPress={() => setSelected(item)}
            >
              <View style={styles.cardMedia}>
                <Image
                  source={{ uri: morphGenerationThumbUri(item, 420) }}
                  style={styles.cardImg}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  recyclingKey={`morph-hist-${item.id}`}
                  transition={100}
                  priority={index < 6 ? "high" : "normal"}
                />
                <LinearGradient
                  colors={["transparent", "rgba(0,0,0,0.82)"]}
                  locations={[0.4, 1]}
                  style={styles.cardGrad}
                />
                {item.before_url && item.after_url ? (
                  <View style={styles.cardChip}>
                    <AppIcon name="swap" size="inline" color="#111111" strokeVariant="ui" />
                    <Text style={styles.cardChipText}>Taqqos</Text>
                  </View>
                ) : null}
                <Text
                  style={[styles.cardTitle, { fontSize: fs(12) }]}
                  numberOfLines={1}
                >
                  {item.title || item.style_id}
                </Text>
              </View>
            </PressableFeedback>
            </Animated.View>
          )}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FAFAFA" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: scale(14),
    paddingBottom: verticalScale(12),
  },
  topCenter: { alignItems: "center", gap: moderateScale(2) },
  topTitle: { ...typographyStyle("navigationTitle", fontSize), color: "#111111", letterSpacing: -0.3 },
  topSub: { ...typographyStyle("footerVersion", fontSize), ...appFontSemibold, color: "#737373" },
  filterRow: {
    flexDirection: "row",
    gap: moderateScale(8),
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(8),
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(4),
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(8),
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(17,17,17,0.12)",
    backgroundColor: "#FFF",
  },
  filterChipActive: { backgroundColor: "#111111", borderColor: "#111111" },
  filterChipText: { ...typographyStyle("caption", fontSize), ...appFontSemibold, color: "#111111" },
  filterChipTextActive: { color: "#FFFFFF" },
  iconRound: {
    width: scale(40),
    height: scale(40),
    borderRadius: moderateScale(14),
    backgroundColor: "#FFFFFF",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(17,17,17,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  list: { paddingHorizontal: scale(20), paddingBottom: verticalScale(28), gap: moderateScale(12) },
  row: { gap: moderateScale(12) },
  card: {
    borderRadius: moderateScale(18),
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
  },
  cardMedia: {
    aspectRatio: 3 / 4,
    backgroundColor: "#F0F0F0",
    position: "relative",
  },
  cardImg: { width: "100%", height: "100%" },
  cardGrad: {
    ...StyleSheet.absoluteFill,
  },
  cardChip: {
    position: "absolute",
    left: scale(8),
    top: verticalScale(8),
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(4),
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 999,
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(4),
  },
  cardChipText: { color: "#FFF", fontSize: fontSize(10), fontWeight: "700" },
  cardTitle: {
    position: "absolute",
    left: scale(10),
    right: scale(10),
    bottom: verticalScale(10),
    color: "#FFF",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: verticalScale(1) },
    textShadowRadius: 3,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: scale(32),
    gap: moderateScale(8),
  },
  emptyIcon: {
    width: scale(64),
    height: scale(64),
    borderRadius: moderateScale(20),
    backgroundColor: "#F0F0F0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: verticalScale(6),
  },
  emptyTitle: { fontSize: fontSize(18), color: "#111111" },
  emptySub: {
    textAlign: "center",
    color: "#737373",
    fontSize: fontSize(13),
    lineHeight: fontSize(18),
  },
  err: { color: "#737373", textAlign: "center" },
  retry: {
    marginTop: verticalScale(10),
    backgroundColor: "#111111",
    borderRadius: 999,
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(10),
  },
  retryText: {...appFontBold, color: "#FFFFFF" },
});
