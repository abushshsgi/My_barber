import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../ui/DynamicAppIcon";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = {
  beforeUri: string;
  afterUri: string;
  width: number;
  height: number;
  title?: string;
  /** clean — oq premium detail; dark (default) — gradient + qora fon. */
  variant?: "dark" | "clean";
};

/**
 * Siljiydigan Oldin/Keyin — kartani to‘ldiradi (cover) + pastki gradient.
 */
export function BeforeAfterSlider({
  beforeUri,
  afterUri,
  width,
  height,
  title,
  variant = "dark",
}: Props) {
  const clean = variant === "clean";
  const split = useSharedValue(width * 0.5);
  const startX = useSharedValue(width * 0.5);

  useEffect(() => {
    split.value = width * 0.5;
    startX.value = width * 0.5;
  }, [width, split, startX]);

  const pan = Gesture.Pan()
    .onBegin(() => {
      startX.value = split.value;
    })
    .onUpdate((e) => {
      const next = startX.value + e.translationX;
      split.value = Math.min(width - 18, Math.max(18, next));
    });

  const beforeClip = useAnimatedStyle(() => ({
    width: split.value,
  }));

  const handleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: split.value - 18 }],
  }));

  const tagBox = clean ? styles.tagClean : styles.tagDark;
  const tagLabel = clean ? styles.tagTextClean : styles.tagText;

  return (
    <View
      style={[
        styles.root,
        clean ? styles.rootClean : styles.rootDark,
        { width, height },
      ]}
    >
      <View style={[styles.layer, { width, height }]}>
        <Image
          source={{ uri: afterUri }}
          style={styles.img}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
        <View style={[styles.tagRight, tagBox]}>
          <Text style={tagLabel}>Keyin</Text>
        </View>
      </View>

      <Animated.View style={[styles.beforeClip, beforeClip, { height }]}>
        <View style={{ width, height }}>
          <Image
            source={{ uri: beforeUri }}
            style={styles.img}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        </View>
        <View style={[styles.tagLeft, tagBox]}>
          <Text style={tagLabel}>Oldin</Text>
        </View>
      </Animated.View>

      {!clean ? (
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.88)"]}
          locations={[0.45, 0.75, 1]}
          style={styles.grad}
          pointerEvents="none"
        />
      ) : null}

      {!clean && title ? (
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      ) : null}

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.handleHit, handleStyle, { height }]}>
          <View style={[styles.divider, clean && styles.dividerClean]} />
          <View style={[styles.handleKnob, clean && styles.handleKnobClean]}>
            <AppIcon name="swap" size="chevron" color="#111111" strokeVariant="ui" />
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    overflow: "hidden",
    borderRadius: moderateScale(20),
  },
  rootDark: {
    backgroundColor: "#111111",
  },
  rootClean: {
    backgroundColor: "#F3F4F6",
    borderRadius: moderateScale(24),
  },
  layer: {
    ...StyleSheet.absoluteFill,
  },
  beforeClip: {
    position: "absolute",
    left: 0,
    top: 0,
    overflow: "hidden",
  },
  img: {
    width: "100%",
    height: "100%",
  },
  grad: {
    ...StyleSheet.absoluteFill,
    zIndex: 2,
  },
  title: {
    position: "absolute",
    left: scale(14),
    right: scale(14),
    bottom: verticalScale(14),
    zIndex: 3,
    color: "#FFF",
    fontSize: fontSize(16),
    letterSpacing: -0.2,
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  tagLeft: {
    position: "absolute",
    left: scale(10),
    top: verticalScale(10),
    borderRadius: 999,
    paddingHorizontal: scale(9),
    paddingVertical: verticalScale(4),
    zIndex: 3,
  },
  tagRight: {
    position: "absolute",
    right: scale(10),
    top: verticalScale(10),
    borderRadius: 999,
    paddingHorizontal: scale(9),
    paddingVertical: verticalScale(4),
    zIndex: 3,
  },
  tagDark: {
    backgroundColor: "rgba(0,0,0,0.7)",
  },
  tagClean: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(17,17,17,0.08)",
  },
  tagText: {
    color: "#FFF",
    fontSize: fontSize(11),
    fontWeight: "700",
  },
  tagTextClean: {
    color: "#737373",
    fontSize: fontSize(11),
    fontWeight: "600",
  },
  handleHit: {
    position: "absolute",
    top: 0,
    width: scale(36),
    alignItems: "center",
    justifyContent: "center",
    zIndex: 4,
  },
  divider: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: scale(2),
    backgroundColor: "#FFF",
  },
  dividerClean: {
    width: StyleSheet.hairlineWidth * 2,
    backgroundColor: "rgba(17,17,17,0.14)",
  },
  handleKnob: {
    width: scale(36),
    height: scale(36),
    borderRadius: moderateScale(18),
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(0,0,0,0.08)",
  },
  handleKnobClean: {
    width: scale(32),
    height: scale(32),
    borderRadius: moderateScale(16),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(17,17,17,0.1)",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
});
