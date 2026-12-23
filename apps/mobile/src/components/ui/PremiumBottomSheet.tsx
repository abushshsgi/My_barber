import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { safeBottom } from "../../lib/safe-area";
import { SPACING } from "../../theme/mobile-tokens";
import { moderateScale, scale, verticalScale } from "../../utils/responsive";
import { SafeModal } from "./SafeModal";

export const PREMIUM_SHEET_BACKDROP_OPACITY = 0.35;
export const PREMIUM_SHEET_RADIUS_DP = 24;
export const PREMIUM_SHEET_OPEN_SPRING = {
  duration: 300,
  dampingRatio: 0.8,
  reduceMotion: ReduceMotion.System,
} as const;
export const PREMIUM_SHEET_CLOSE_MS = 220;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

function rubberBandUp(y: number) {
  "worklet";
  if (y >= 0) return y;
  return y * 0.2;
}

function projectVelocity(velocity: number) {
  "worklet";
  const deceleration = 0.997;
  return (velocity * deceleration) / (1 - deceleration);
}

export type PremiumBottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Sheet yopilib modal olib tashlangandan keyin (masalan, native picker ochish). */
  onDismissed?: () => void;
  children: ReactNode;
  backgroundColor: string;
  borderColor: string;
  handleColor: string;
};

export function PremiumBottomSheet({
  visible,
  onClose,
  onDismissed,
  children,
  backgroundColor,
  borderColor,
  handleColor,
}: PremiumBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const openedOnce = useRef(false);

  const translateY = useSharedValue(400);
  const sheetHeight = useSharedValue(400);
  const dragStart = useSharedValue(0);
  const backdropProgress = useSharedValue(0);

  const finishUnmounted = useCallback(() => {
    setMounted(false);
    openedOnce.current = false;
    onDismissed?.();
  }, [onDismissed]);

  const runCloseAnimation = useCallback(() => {
    const height = sheetHeight.value;
    cancelAnimation(translateY);
    backdropProgress.value = withTiming(0, {
      duration: reduceMotion ? 1 : PREMIUM_SHEET_CLOSE_MS,
      easing: EASE_OUT,
    });
    if (reduceMotion) {
      translateY.value = 0;
      translateY.value = withTiming(0, { duration: 1 }, (finished) => {
        if (finished) runOnJS(finishUnmounted)();
      });
      return;
    }
    translateY.value = withTiming(
      height,
      { duration: PREMIUM_SHEET_CLOSE_MS, easing: EASE_OUT },
      (finished) => {
        if (finished) runOnJS(finishUnmounted)();
      },
    );
  }, [backdropProgress, finishUnmounted, reduceMotion, sheetHeight, translateY]);

  const runOpenAnimation = useCallback(() => {
    const height = sheetHeight.value;
    cancelAnimation(translateY);
    backdropProgress.value = withTiming(1, {
      duration: reduceMotion ? 1 : PREMIUM_SHEET_OPEN_SPRING.duration,
      easing: EASE_OUT,
    });
    if (reduceMotion) {
      translateY.value = 0;
      return;
    }
    translateY.value = height;
    translateY.value = withSpring(0, PREMIUM_SHEET_OPEN_SPRING);
  }, [backdropProgress, reduceMotion, sheetHeight, translateY]);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    runCloseAnimation();
  }, [visible, mounted, runCloseAnimation]);

  const onSheetLayout = useCallback(
    (height: number) => {
      if (height <= 0) return;
      sheetHeight.value = height;
      if (visible && !openedOnce.current) {
        openedOnce.current = true;
        runOpenAnimation();
      }
    },
    [runOpenAnimation, sheetHeight, visible],
  );

  const requestDismiss = useCallback(() => {
    if (!visible) return;
    onClose();
  }, [onClose, visible]);

  const panGesture = useMemo(() => {
    return Gesture.Pan()
      .activeOffsetY(10)
      .failOffsetX([-24, 24])
      .onStart(() => {
        cancelAnimation(translateY);
        dragStart.value = translateY.value;
      })
      .onUpdate((e) => {
        const next = dragStart.value + e.translationY;
        translateY.value = next >= 0 ? next : rubberBandUp(next);
      })
      .onEnd((e) => {
        const height = sheetHeight.value;
        const projected = translateY.value + projectVelocity(e.velocityY);
        if (projected > height * 0.35 || e.velocityY > 900) {
          runOnJS(requestDismiss)();
        } else {
          translateY.value = withSpring(0, {
            ...PREMIUM_SHEET_OPEN_SPRING,
            velocity: e.velocityY,
          });
        }
      });
  }, [dragStart, requestDismiss, sheetHeight, translateY]);

  const backdropStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { opacity: backdropProgress.value * PREMIUM_SHEET_BACKDROP_OPACITY };
    }
    const height = Math.max(sheetHeight.value, 1);
    const dragFade = interpolate(
      translateY.value,
      [0, height],
      [1, 0],
      Extrapolation.CLAMP,
    );
    return { opacity: backdropProgress.value * dragFade * PREMIUM_SHEET_BACKDROP_OPACITY };
  });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reduceMotion ? 0 : translateY.value }],
  }));

  if (!mounted) return null;

  const bottomPad = safeBottom(insets.bottom, verticalScale(SPACING.compact));

  return (
    <SafeModal
      visible
      transparent
      animationType="none"
      onRequestClose={requestDismiss}
      accessibilityViewIsModal
    >
      <View style={styles.root} pointerEvents="box-none">
        <Animated.View style={[styles.backdrop, backdropStyle]} pointerEvents="box-none">
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={requestDismiss}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            sheetStyle,
            {
              backgroundColor,
              borderColor,
              paddingBottom: bottomPad,
              borderTopLeftRadius: moderateScale(PREMIUM_SHEET_RADIUS_DP),
              borderTopRightRadius: moderateScale(PREMIUM_SHEET_RADIUS_DP),
            },
          ]}
          onLayout={(e) => onSheetLayout(e.nativeEvent.layout.height)}
        >
          <GestureDetector gesture={panGesture}>
            <View style={styles.handleZone} accessibilityRole="adjustable">
              <View style={[styles.handle, { backgroundColor: handleColor }]} />
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </View>
    </SafeModal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#000000",
  },
  sheet: {
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: verticalScale(SPACING.compact),
  },
  handleZone: {
    alignItems: "center",
    paddingVertical: verticalScale(SPACING.compact),
    minHeight: verticalScale(28),
    justifyContent: "center",
  },
  handle: {
    width: scale(36),
    height: verticalScale(4),
    borderRadius: moderateScale(2),
  },
});