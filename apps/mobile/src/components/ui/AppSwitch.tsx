import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useReducedMotion } from "react-native-reanimated";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { useShellTheme } from "../../lib/useShellTheme";

type Props = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  /** Morf settings — MorphAppearance ranglari */
  morph?: boolean;
  accessibilityLabel?: string;
};

const TRACK_W = 51;
const TRACK_H = 31;
const THUMB = 27;
const PAD = 2;
const TRAVEL = TRACK_W - THUMB - PAD * 2;

/** Minimal Premium monochrome switch — barcha sozlamalar uchun yagona komponent. */
export function AppSwitch({
  value,
  onValueChange,
  disabled,
  morph,
  accessibilityLabel,
}: Props) {
  const morphPal = useMorphAppearance();
  const shell = useShellTheme();
  const reduceMotion = useReducedMotion();
  const themeKey = morph ? morphPal.colors.theme : shell.status;
  const offColor = morph ? morphPal.colors.track : shell.iconTile;
  const onColor = morph ? morphPal.colors.fg : shell.fg;
  const thumbOnDark = themeKey === "dark";

  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = value ? 1 : 0;
      return;
    }
    progress.value = withSpring(value ? 1 : 0, {
      damping: 18,
      stiffness: 240,
      mass: 0.65,
    });
  }, [progress, reduceMotion, value]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [offColor, onColor]),
    opacity: disabled ? 0.45 : 1,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: PAD + progress.value * TRAVEL }],
  }));

  return (
    <Pressable
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        <View
          pointerEvents="none"
          style={[
            styles.inset,
            {
              borderColor: thumbOnDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.14)",
            },
          ]}
        />
        <Animated.View
          style={[
            styles.thumb,
            thumbStyle,
            { backgroundColor: thumbOnDark ? "#101010" : "#FFFFFF" },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

export const APP_SWITCH_TRACK = { width: TRACK_W, height: TRACK_H } as const;

const styles = StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
    justifyContent: "center",
  },
  inset: {
    ...StyleSheet.absoluteFill,
    borderRadius: TRACK_H / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumb: {
    position: "absolute",
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    shadowOpacity: 0,
    elevation: 0,
  },
});