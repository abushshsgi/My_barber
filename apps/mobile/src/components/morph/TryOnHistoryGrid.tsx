import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { memo, type ReactNode, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, useReducedMotion } from "react-native-reanimated";
import type { MorphAiGeneration } from "../../api/ai";
import { morphGenerationThumbUri } from "../../lib/morph-generations-list";
import { PressableFeedback } from "../ui/PressableFeedback";
import { Skeleton } from "../ui/Skeleton";
import {
  ASPECT,
  fontSize,
  moderateScale,
  radius,
  scale,
  verticalScale,
} from "../../utils/responsive";

type GridTone = "sheet" | "screen";

type Props = {
  items: MorphAiGeneration[];
  cardWidth: number;
  gap: number;
  onPressItem: (item: MorphAiGeneration) => void;
  /** Panel ochilganda stagger animatsiyasi qayta ishga tushsin. */
  animateToken?: number;
  tone?: GridTone;
  thumbWidth?: number;
  empty?: ReactNode;
};

const HistoryGridCard = memo(function HistoryGridCard({
  item,
  width,
  index,
  animate,
  tone,
  thumbWidth,
  onPress,
}: {
  item: MorphAiGeneration;
  width: number;
  index: number;
  animate: boolean;
  tone: GridTone;
  thumbWidth: number;
  onPress: () => void;
}) {
  const uri = useMemo(
    () => morphGenerationThumbUri(item, thumbWidth),
    [item.after_url, item.before_url, item.id, thumbWidth],
  );
  const entering = animate
    ? FadeInUp.duration(220).delay(Math.min(index, 8) * 45)
    : undefined;
  const priority = index < 4 ? ("high" as const) : ("normal" as const);

  return (
    <Animated.View entering={entering}>
      <PressableFeedback
        style={[styles.card, tone === "screen" && styles.cardScreen, { width }]}
        onPress={onPress}
        accessibilityRole="button"
      >
        <View style={[styles.media, tone === "screen" && styles.mediaScreen]}>
          {uri ? (
            <Image
              source={{ uri }}
              style={styles.img}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={`tryon-hist-${item.id}-${thumbWidth}`}
              transition={100}
              priority={priority}
            />
          ) : (
            <View style={styles.imgFallback} />
          )}
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.75)"]}
            locations={[0.35, 1]}
            style={StyleSheet.absoluteFill}
          />
          <Text style={styles.title} numberOfLines={1}>
            {item.title || item.style_id}
          </Text>
        </View>
      </PressableFeedback>
    </Animated.View>
  );
});

export function TryOnHistoryGridSkeleton({
  cardWidth,
  gap,
  count = 4,
  paddingHorizontal = 0,
}: {
  cardWidth: number;
  gap: number;
  count?: number;
  paddingHorizontal?: number;
}) {
  return (
    <View style={[styles.grid, { gap, paddingHorizontal }]}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={`skel-${index}`} style={[styles.card, { width: cardWidth }]}>
          <View style={styles.media}>
            <Skeleton style={StyleSheet.absoluteFill} radius={radius.md} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function TryOnHistoryGrid({
  items,
  cardWidth,
  gap,
  onPressItem,
  animateToken = 0,
  tone = "sheet",
  thumbWidth = 360,
  empty,
}: Props) {
  const reduced = useReducedMotion();
  const animate = animateToken > 0 && !reduced;

  if (items.length === 0) {
    return empty ? <>{empty}</> : null;
  }

  return (
    <View style={[styles.grid, { gap }]}>
      {items.map((item, index) => (
        <HistoryGridCard
          key={item.id}
          item={item}
          width={cardWidth}
          index={index}
          animate={animate}
          tone={tone}
          thumbWidth={thumbWidth}
          onPress={() => onPressItem(item)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingBottom: verticalScale(4),
  },
  card: {
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: "rgba(0,0,0,0.06)",
  },
  cardScreen: {
    borderRadius: moderateScale(18),
    backgroundColor: "#FFFFFF",
  },
  media: {
    width: "100%",
    aspectRatio: ASPECT.portrait,
    backgroundColor: "rgba(0,0,0,0.06)",
    position: "relative",
  },
  mediaScreen: {
    aspectRatio: 3 / 4,
    backgroundColor: "#F0F0F0",
  },
  img: { width: "100%", height: "100%" },
  imgFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#E5E5E5",
  },
  title: {
    position: "absolute",
    left: scale(8),
    right: scale(8),
    bottom: scale(8),
    color: "#FFF",
    fontSize: fontSize(11),
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowOffset: { width: 0, height: verticalScale(1) },
    textShadowRadius: 3,
  },
});