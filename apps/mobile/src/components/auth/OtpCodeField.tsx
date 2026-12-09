import { useRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { OTP_LENGTH, otpDigits } from "../../auth/otp";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize } from "../../utils/responsive";

type Props = {
  value: string;
  onChange: (next: string) => void;
  label: string;
  disabled?: boolean;
};

/** Bitta maydon — SMS autofill va backenddagi 4 raqamli kod. */
export function OtpCodeField({ value, onChange, label, disabled }: Props) {
  const inputRef = useRef<TextInput>(null);
  const digits = otpDigits(value);
  const active = Math.min(digits.length, OTP_LENGTH - 1);

  return (
    <Pressable
      accessibilityRole="none"
      onPress={() => inputRef.current?.focus()}
      style={styles.wrap}
    >
      <View style={styles.row} pointerEvents="none">
        {Array.from({ length: OTP_LENGTH }, (_, index) => {
          const filled = Boolean(digits[index]);
          const focused = digits.length < OTP_LENGTH ? index === digits.length : index === active;
          return (
            <View
              key={index}
              style={[
                styles.cell,
                {
                  borderColor: focused ? C.accent : filled ? C.fg : C.border,
                },
              ]}
            >
              <Text
                style={styles.digit}
                maxFontSizeMultiplier={1.4}
              >
                {filled ? digits[index] : ""}
              </Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={inputRef}
        value={digits}
        onChangeText={(next) => onChange(otpDigits(next))}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        importantForAutofill="yes"
        autoFocus
        editable={!disabled}
        maxLength={OTP_LENGTH}
        caretHidden
        accessibilityLabel={label}
        style={styles.capture}
      />
    </Pressable>
  );
}

export const AuthOtpInput = OtpCodeField;

const styles = StyleSheet.create({
  wrap: {
    minHeight: 60,
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  cell: {
    flex: 1,
    maxWidth: 72,
    height: 60,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: C.field,
    alignItems: "center",
    justifyContent: "center",
  },
  digit: {
    fontSize: fontSize(24),
    lineHeight: fontSize(30),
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
