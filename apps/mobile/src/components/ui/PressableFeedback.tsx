import type { ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../theme/mobile-tokens";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = PressableProps & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Visual scale on press (ignored when reduced motion). */
  pressedScale?: number;
  /** Optional opacity on press alongside scale. */
  pressedOpacity?: number;
};

/**
 * Lightweight press feedback — scale ~0.98, 100–150ms (animate-expo / HIG).
 */
export function PressableFeedback({
  children,
  style,
  pressedScale = 0.98,
  pressedOpacity = 0.92,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const duration = MOTION.press;

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const restore = () => {
    scale.value = withTiming(1, { duration });
    opacity.value = withTiming(1, { duration });
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      style={[animStyle, style]}
      onPressIn={(e) => {
        if (disabled) return;
        if (!reduced) {
          scale.value = withTiming(pressedScale, { duration });
        }
        if (pressedOpacity < 1) {
          opacity.value = withTiming(pressedOpacity, { duration });
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!disabled) restore();
        onPressOut?.(e);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}