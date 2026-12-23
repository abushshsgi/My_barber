import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../../components/ui/DynamicAppIcon";
import { Image } from "expo-image";
import { useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { MorphAiGeneration } from "../../api/ai";
import { resolveMediaUrl } from "../../api/media";
import { BeforeAfterSlider } from "../../components/morph/BeforeAfterSlider";
import { NativeBackButton, NativeBackSpacer } from "../../components/ui/NativeBackButton";
import { PressableFeedback } from "../../components/ui/PressableFeedback";
import { safeBottom, safeTop } from "../../lib/safe-area";
import { appFontSemibold } from "../../theme/app-font";
import { fontSize, moderateScale, radius, scale, verticalScale } from "../../utils/responsive";

type Busy = "share" | "download" | "delete" | null;

type Props = {
  item: MorphAiGeneration;
  busyAction: Busy;
  onClose: () => void;
  onDownload: () => void;
  onShare: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
};

function mediaUri(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  return resolveMediaUrl(url, { width: 1080 }) || url;
}

export function MorphHistoryLookDetail({
  item,
  busyAction,
  onClose,
  onDownload,
  onShare,
  onToggleFavorite,
  onDelete,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, height: winH } = useWindowDimensions();
  const reduced = useReducedMotion();
  const lookTitle = item.title || item.style_id || "Look";

  const canCompare = !!(item.before_url && item.after_url);
  const beforeUri = mediaUri(item.before_url);
  const afterUri = mediaUri(item.after_url);
  const soloUri = mediaUri(item.after_url || item.before_url);

  const { compareW, compareH } = useMemo(() => {
    const w = width - scale(32);
    const top = safeTop(insets.top, 0) + verticalScale(52);
    const bottom = safeBottom(insets.bottom, 0) + verticalScale(168);
    const maxH = Math.max(verticalScale(280), winH - top - bottom);
    const h = Math.min(w * 1.12, maxH);
    return { compareW: w, compareH: h };
  }, [insets.bottom, insets.top, width, winH]);

  const openMenu = () => {
    Alert.alert("Amallar", undefined, [
      { text: "O‘chirish", style: "destructive", onPress: onDelete },
      { text: "Bekor", style: "cancel" },
    ]);
  };

  return (
    <Animated.View
      entering={reduced ? undefined : FadeIn.duration(220)}
      style={[styles.root, { paddingTop: safeTop(insets.top, 0) }]}
    >
      <View style={styles.topBar}>
        <NativeBackButton
          onPress={onClose}
          backgroundColor="#FFFFFF"
          color="#111111"
        />
        <NativeBackSpacer />
        <PressableFeedback
          onPress={openMenu}
          style={styles.menuBtn}
          accessibilityRole="button"
          accessibilityLabel="Ko‘proq"
          hitSlop={8}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color="#111111" />
        </PressableFeedback>
      </View>

      <View style={styles.stage}>
        {canCompare && beforeUri && afterUri ? (
          <BeforeAfterSlider
            variant="clean"
            beforeUri={beforeUri}
            afterUri={afterUri}
            width={compareW}
            height={compareH}
          />
        ) : soloUri ? (
          <View style={[styles.soloFrame, { width: compareW, height: compareH }]}>
            <Image
              source={{ uri: soloUri }}
              style={styles.soloImg}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={120}
            />
          </View>
        ) : null}

        <Text style={styles.lookTitle} numberOfLines={2}>
          {lookTitle}
        </Text>
        {canCompare ? (
          <Text style={styles.hint}>Chiziqni suring — Oldin / Keyin</Text>
        ) : null}
      </View>

      <View style={[styles.actions, { paddingBottom: safeBottom(insets.bottom, verticalScale(12)) }]}>
        <PressableFeedback
          style={styles.downloadBtn}
          onPress={onDownload}
          disabled={!!busyAction}
        >
          {busyAction === "download" ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <AppIcon name="download" size="button" color="#FFFFFF" strokeVariant="ui" />
              <Text style={styles.downloadText}>Yuklab olish</Text>
            </>
          )}
        </PressableFeedback>

        <View style={styles.row}>
          <PressableFeedback style={styles.secondaryBtn} onPress={onToggleFavorite}>
            <Ionicons
              name={item.is_favorite ? "heart" : "heart-outline"}
              size={18}
              color="#111111"
            />
            <Text style={styles.secondaryText}>
              {item.is_favorite ? "Sevimli" : "Saqlash"}
            </Text>
          </PressableFeedback>

          <PressableFeedback
            style={styles.secondaryBtn}
            onPress={onShare}
            disabled={!!busyAction}
          >
            {busyAction === "share" ? (
              <ActivityIndicator color="#111111" />
            ) : (
              <>
                <AppIcon name="share" size="chevron" color="#111111" strokeVariant="ui" />
                <Text style={styles.secondaryText}>Ulashish</Text>
              </>
            )}
          </PressableFeedback>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: scale(14),
    paddingBottom: verticalScale(8),
  },
  menuBtn: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(17,17,17,0.1)",
  },
  stage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: scale(16),
    gap: verticalScale(10),
  },
  soloFrame: {
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
  },
  soloImg: { width: "100%", height: "100%" },
  lookTitle: {
    ...appFontSemibold,
    color: "#111111",
    fontSize: fontSize(18),
    lineHeight: fontSize(24),
    letterSpacing: -0.3,
    textAlign: "center",
    paddingHorizontal: scale(8),
    maxWidth: "100%",
  },
  hint: {
    color: "#A3A3A3",
    fontSize: fontSize(12),
    lineHeight: fontSize(16),
    fontWeight: "500",
    textAlign: "center",
  },
  actions: {
    paddingHorizontal: scale(20),
    gap: moderateScale(10),
    paddingTop: verticalScale(4),
  },
  downloadBtn: {
    minHeight: verticalScale(48),
    borderRadius: radius.md,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(8),
  },
  downloadText: {
    color: "#FFFFFF",
    fontSize: fontSize(14),
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    gap: moderateScale(10),
  },
  secondaryBtn: {
    flex: 1,
    minHeight: verticalScale(44),
    borderRadius: radius.md,
    backgroundColor: "#FFFFFF",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(17,17,17,0.12)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(6),
  },
  secondaryText: {
    color: "#111111",
    fontWeight: "600",
    fontSize: fontSize(13),
  },
});