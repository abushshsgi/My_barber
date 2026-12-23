import { useMemo, useRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { normalizeOtpLength, otpDigits, type OtpLength } from "../../auth/otp";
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

/** Bitta yashirin maydon — SMS autofill; vizual kataklar `length` ga mos. */
export function OtpCodeField({
  value,
  onChange,
  label,
  length = 4,
  disabled,
  hasError,
  autoFocus = true,
}: Props) {
  const inputRef = useRef<TextInput>(null);
  const otpLength = normalizeOtpLength(length);
  const layout = useMemo(() => cellLayoutForLength(otpLength), [otpLength]);
  const digits = otpDigits(value, otpLength);
  const active = Math.min(digits.length, otpLength - 1);

  const handleChange = (next: string) => {
    onChange(otpDigits(next, otpLength));
  };

  return (
    <Pressable
      accessibilityRole="none"
      onPress={() => inputRef.current?.focus()}
      style={styles.wrap}
    >
      <View style={[styles.row, { gap: layout.gap, maxWidth: layout.maxWidth }]} pointerEvents="none">
        {Array.from({ length: otpLength }, (_, index) => {
          const filled = Boolean(digits[index]);
          const focused =
            !hasError && (digits.length < otpLength ? index === digits.length : index === active);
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
        onChangeText={handleChange}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        importantForAutofill="yes"
        autoFocus={autoFocus}
        editable={!disabled}
        maxLength={otpLength}
        caretHidden
        accessibilityLabel={label}
        style={styles.capture}
      />
    </Pressable>
  );
}

function cellLayoutForLength(length: OtpLength) {
  if (length === 6) {
    return {
      cell: moderateScale(52),
      gap: 8,
      maxWidth: 360,
      radius: moderateScale(16),
      fontSize: fontSize(22),
      lineHeight: fontSize(28),
    };
  }
  return {
    cell: moderateScale(64),
    gap: 12,
    maxWidth: 320,
    radius: moderateScale(18),
    fontSize: fontSize(26),
    lineHeight: fontSize(32),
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