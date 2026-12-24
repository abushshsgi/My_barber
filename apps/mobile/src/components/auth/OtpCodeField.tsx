import { useMemo, useRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { OTP_LENGTH, otpDigits } from "../../auth/otp";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, moderateScale } from "../../utils/responsive";

type Props = {
  value: string;
  onChange: (next: string) => void;
  label: string;
  length?: number;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
};

/** Bitta maydon — SMS autofill va backend `code_length` bo'yicha katakchalar. */
export function OtpCodeField({
  value,
  onChange,
  label,
  length = OTP_LENGTH,
  disabled,
  hasError,
  autoFocus = true,
}: Props) {
  const inputRef = useRef<TextInput>(null);
  const layout = useMemo(() => cellLayoutForLength(length), [length]);
  const digits = otpDigits(value, length);
  const active = Math.min(digits.length, length - 1);

  return (
    <Pressable
      accessibilityRole="none"
      onPress={() => inputRef.current?.focus()}
      style={styles.wrap}
    >
      <View style={[styles.row, { gap: layout.gap, maxWidth: layout.maxWidth }]} pointerEvents="none">
        {Array.from({ length }, (_, index) => {
          const filled = Boolean(digits[index]);
          const focused =
            !hasError && (digits.length < length ? index === digits.length : index === active);
          const borderColor = hasError
            ? C.destructive
            : focused
              ? C.accent
              : filled
                ? C.fg
                : C.border;

          return (
            <View
              key={index}
              style={[
                styles.cell,
                {
                  width: layout.cell,
                  height: layout.cell,
                  borderRadius: layout.radius,
                },
                { borderColor },
              ]}
            >
              <Text style={[styles.digit, { fontSize: layout.fontSize, lineHeight: layout.lineHeight }]} maxFontSizeMultiplier={1.4}>
                {filled ? digits[index] : ""}
              </Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={inputRef}
        value={digits}
        onChangeText={(next) => onChange(otpDigits(next, length))}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        importantForAutofill="yes"
        autoFocus={autoFocus}
        editable={!disabled}
        maxLength={length}
        caretHidden
        accessibilityLabel={label}
        style={styles.capture}
      />
    </Pressable>
  );
}

function cellLayoutForLength(length: number) {
  if (length <= 4) {
    return {
      cell: moderateScale(64),
      gap: 12,
      maxWidth: 320,
      radius: moderateScale(18),
      fontSize: fontSize(26),
      lineHeight: fontSize(32),
    };
  }
  if (length <= 6) {
    return {
      cell: moderateScale(52),
      gap: 8,
      maxWidth: 360,
      radius: moderateScale(16),
      fontSize: fontSize(22),
      lineHeight: fontSize(28),
    };
  }
  const gap = 8;
  const maxWidth = 360;
  return {
    cell: Math.min(moderateScale(52), Math.floor((maxWidth - gap * (length - 1)) / length)),
    gap,
    maxWidth,
    radius: moderateScale(14),
    fontSize: fontSize(20),
    lineHeight: fontSize(26),
  };
}

export const AuthOtpInput = OtpCodeField;

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    minHeight: 68,
    justifyContent: "center",
    alignItems: "center",
  },
  row: {
    flexDirection: "row",
    justifyContent: "center",
    width: "100%",
  },
  cell: {
    borderWidth: 1.5,
    backgroundColor: C.field,
    alignItems: "center",
    justifyContent: "center",
  },
  digit: {
    color: C.fg,
    fontWeight: "600",
  },
  capture: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    opacity: 0.02,
    color: "transparent",
  },
});
