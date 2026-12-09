import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeBackButton } from "../ui/NativeBackButton";
import { setAppLanguage, type AppLang } from "../../i18n/config";
import { safeBottom, safeTop } from "../../lib/safe-area";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, useResponsive } from "../../utils/responsive";

const LANGS: AppLang[] = ["uz", "ru", "en"];
const FIELD_H = 58;
const PRIMARY_H = 56;
const SECONDARY_H = 52;
const RADIUS = 20;
const PRIMARY_RADIUS = 28;
const CHIP_H = 40;
const CHIP_RADIUS = 12;
const LOGO_W = 120;
const LOGO_H = Math.round((LOGO_W * 89) / 359);
const WORDMARK = require("../../../assets/brand/mysaloon-wordmark-on-light.png");

function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <Path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <Path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <Path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </Svg>
  );
}

export function AuthScreenContainer({
  onBack,
  landing,
  children,
}: {
  onBack: () => void;
  /** Kirish bosqichi: forma vertikal markazda, huquqiy matn pastda. */
  landing?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { isSmall } = useResponsive();

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: C.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar style="dark" />
      <View
        style={[
          styles.frame,
          {
            paddingTop: safeTop(insets.top, 4),
            paddingBottom: safeBottom(insets.bottom, landing ? 12 : 8),
          },
        ]}
      >
        <AuthHeader onBack={onBack} />
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            landing && styles.scrollContentLanding,
            {
              paddingTop: landing ? (isSmall ? 4 : 8) : isSmall ? 20 : 32,
              paddingBottom: isSmall ? 8 : 12,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

export function AuthHeader({ onBack }: { onBack: () => void }) {
  const { t, i18n } = useTranslation();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const current = (i18n.resolvedLanguage || i18n.language || "uz").slice(0, 2) as AppLang;
  const selected = LANGS.includes(current) ? current : "uz";

  return (
    <View style={styles.header}>
      <View style={styles.logoSlot} pointerEvents="none">
        <Image
          source={WORDMARK}
          accessibilityLabel="MySaloon"
          resizeMode="contain"
          style={styles.logo}
        />
      </View>
      <View style={styles.headerBar}>
        <NativeBackButton
          onPress={onBack}
          accessibilityLabel={t("common.back")}
          color={C.fg}
          backgroundColor={C.bg}
          style={styles.backBtn}
        />
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t(`auth.lang.${selected}`)}
          accessibilityState={{ expanded: open }}
          hitSlop={6}
          style={styles.langChip}
        >
          <Text maxFontSizeMultiplier={1.2} style={[styles.langText, { fontWeight: "600" }]}>
            {selected.toUpperCase()}
          </Text>
          <Ionicons name="chevron-down" size={12} color={C.muted} />
        </Pressable>
      </View>
      <Modal
        visible={open}
        transparent
        animationType={reduced ? "none" : "fade"}
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.langBackdrop} onPress={() => setOpen(false)}>
          <View style={styles.langMenu}>
            {LANGS.map((lang) => {
              const active = selected === lang;
              return (
                <Pressable
                  key={lang}
                  onPress={() => {
                    void setAppLanguage(lang);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={t(`auth.lang.${lang}`)}
                  style={styles.langOption}
                >
                  <Text
                    style={[
                      styles.langOptionText,
                      active ? { fontWeight: "700" } : { fontWeight: "500" },
                      { color: active ? C.fg : C.muted },
                    ]}
                  >
                    {lang.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export function AuthTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const { isSmall } = useResponsive();
  return (
    <View style={styles.titleBlock}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.35}
        style={[styles.title, isSmall && styles.titleSmall]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text maxFontSizeMultiplier={1.45} style={[styles.subtitle, { fontWeight: "400" }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  secure?: boolean;
  autoCapitalize?: TextInputProps["autoCapitalize"];
  autoCorrect?: boolean;
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  maxLength?: number;
  autoFocus?: boolean;
  inputMode?: TextInputProps["inputMode"];
};

export function AuthTextField(props: FieldProps) {
  return <AuthField {...props} />;
}

export function AuthField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  secure,
  autoCapitalize = "none",
  autoCorrect = false,
  autoComplete,
  textContentType,
  maxLength,
  autoFocus,
  inputMode,
}: FieldProps) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, focused && styles.fieldFocused]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        keyboardType={keyboardType}
        secureTextEntry={Boolean(secure && hidden)}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        autoComplete={autoComplete}
        textContentType={textContentType}
        maxLength={maxLength}
        autoFocus={autoFocus}
        inputMode={inputMode}
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.5}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.fieldInput, { fontWeight: "400" }]}
      />
      {secure ? (
        <Pressable
          onPress={() => setHidden((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={hidden ? t("auth.showPassword") : t("auth.hidePassword")}
          hitSlop={8}
          style={styles.eye}
        >
          <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={C.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function AuthPhoneInput({
  value,
  onChangeText,
  onCountryPress,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onCountryPress: () => void;
}) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.phone, focused && styles.fieldFocused]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("auth.countryUz")}
        onPress={onCountryPress}
        style={styles.country}
      >
        <Text maxFontSizeMultiplier={1.2} style={[styles.iso, { fontWeight: "500" }]}>
          uz
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={[styles.prefix, { fontWeight: "600" }]}>
          +998
        </Text>
        <Ionicons name="chevron-down" size={12} color={C.muted} />
      </Pressable>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType="phone-pad"
        inputMode="tel"
        textContentType="telephoneNumber"
        autoComplete="tel"
        importantForAutofill="yes"
        placeholder={t("auth.phonePlaceholder")}
        placeholderTextColor={C.muted}
        maxLength={12}
        accessibilityLabel={t("auth.phoneTitle")}
        maxFontSizeMultiplier={1.4}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.phoneInput, { fontWeight: "400" }]}
      />
    </View>
  );
}

export function AuthPrimaryButton({
  label,
  onPress,
  busy,
  disabled,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const blocked = Boolean(busy || disabled);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={busy ? t("common.loading") : label}
      accessibilityState={{ disabled: blocked, busy: Boolean(busy) }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, blocked && styles.dimmed, pressed && styles.pressed]}
    >
      {busy ? (
        <ActivityIndicator color={C.onAccent} />
      ) : (
        <>
          <Text maxFontSizeMultiplier={1.35} style={[styles.primaryText, { fontWeight: "600" }]}>
            {label}
          </Text>
          <View style={styles.primaryArrow} pointerEvents="none">
            <Ionicons name="arrow-forward" size={20} color={C.onAccent} />
          </View>
        </>
      )}
    </Pressable>
  );
}

export function AuthSecondaryButton({
  label,
  onPress,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, disabled && styles.dimmed, pressed && styles.pressed]}
    >
      {icon}
      <Text
        maxFontSizeMultiplier={1.3}
        numberOfLines={2}
        style={[styles.secondaryText, { fontWeight: "500" }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function AuthInlineLink({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return <AuthTextButton label={label} onPress={onPress} disabled={disabled} />;
}

export function AuthTextButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      hitSlop={8}
      style={styles.textBtn}
    >
      <Text maxFontSizeMultiplier={1.4} style={[styles.textBtnLabel, { fontWeight: "500" }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function AuthErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      maxFontSizeMultiplier={1.45}
      style={[styles.error, { fontWeight: "400" }]}
    >
      {message}
    </Text>
  );
}

export function AuthDivider() {
  return <AuthOrDivider />;
}

export function AuthOrDivider() {
  const { t } = useTranslation();
  return (
    <View style={styles.orRow} accessibilityRole="text">
      <View style={styles.orLine} />
      <Text maxFontSizeMultiplier={1.2} style={[styles.orText, { fontWeight: "400" }]}>
        {t("auth.or")}
      </Text>
      <View style={styles.orLine} />
    </View>
  );
}

export function AuthFooter({
  onTerms,
  onPrivacy,
}: {
  onTerms: () => void;
  onPrivacy: () => void;
}) {
  return <AuthLegal onTerms={onTerms} onPrivacy={onPrivacy} />;
}

export function AuthLegal({
  onTerms,
  onPrivacy,
}: {
  onTerms: () => void;
  onPrivacy: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Text maxFontSizeMultiplier={1.45} style={[styles.legal, { fontWeight: "400" }]}>
      {t("auth.termsPrefix")}{" "}
      <Text style={[styles.legalLink, { fontWeight: "500" }]} onPress={onTerms} accessibilityRole="link">
        {t("auth.terms")}
      </Text>{" "}
      {t("auth.termsAnd")}{" "}
      <Text
        style={[styles.legalLink, { fontWeight: "500" }]}
        onPress={onPrivacy}
        accessibilityRole="link"
      >
        {t("auth.privacy")}
      </Text>
      {t("auth.termsSuffix")}
    </Text>
  );
}

export function AuthInviteField({
  open,
  onToggle,
  value,
  onChangeText,
}: {
  open: boolean;
  onToggle: () => void;
  value: string;
  onChangeText: (value: string) => void;
}) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  return (
    <View style={styles.invite}>
      <AuthInlineLink label={t("auth.inviteToggle")} onPress={onToggle} />
      {open ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(180)}>
          <AuthTextField
            label={t("auth.referralCodeLabel")}
            placeholder={t("auth.referralCodePlaceholder")}
            value={value}
            onChangeText={(next) => onChangeText(next.toUpperCase())}
            autoCapitalize="characters"
            maxLength={16}
            autoComplete="off"
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

export { GoogleMark };

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%", alignSelf: "stretch" },
  frame: {
    flex: 1,
    width: "100%",
    alignSelf: "stretch",
    paddingHorizontal: 24,
  },
  scroll: { flex: 1, width: "100%" },
  scrollContent: {
    width: "100%",
    alignSelf: "stretch",
    flexGrow: 1,
  },
  scrollContentLanding: {
    minHeight: "100%",
  },
  header: {
    height: 56,
    width: "100%",
    position: "relative",
    justifyContent: "center",
  },
  headerBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 1,
  },
  backBtn: {
    width: CHIP_H,
    height: CHIP_H,
    borderRadius: CHIP_RADIUS,
  },
  logoSlot: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: LOGO_W,
    height: LOGO_H,
  },
  langChip: {
    minHeight: CHIP_H,
    borderRadius: CHIP_RADIUS,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    backgroundColor: C.bg,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingLeft: 12,
    paddingRight: 8,
  },
  langText: {
    fontSize: 13,
    letterSpacing: 0.4,
    color: C.fg,
  },
  langBackdrop: {
    flex: 1,
    backgroundColor: "rgba(17,17,17,0.18)",
    justifyContent: "flex-start",
    alignItems: "flex-end",
    paddingTop: 72,
    paddingRight: 28,
  },
  langMenu: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    backgroundColor: C.card,
    minWidth: 96,
    overflow: "hidden",
  },
  langOption: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  langOptionText: {
    fontSize: 14,
  },
  titleBlock: {
    gap: 10,
    width: "100%",
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
    color: C.fg,
    textAlign: "left",
    fontWeight: "700",
  },
  pressed: { opacity: 0.92 },
  titleSmall: {
    fontSize: 28,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: C.muted,
  },
  field: {
    minHeight: FIELD_H,
    borderRadius: RADIUS,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: C.field,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldFocused: {
    borderColor: C.accent,
  },
  fieldInput: {
    flex: 1,
    minHeight: FIELD_H - 2,
    fontSize: fontSize(16),
    paddingVertical: 12,
    color: C.fg,
  },
  eye: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  phone: {
    width: "100%",
    minHeight: FIELD_H,
    borderRadius: RADIUS,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: C.field,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  country: {
    minHeight: FIELD_H - 2,
    paddingLeft: 14,
    paddingRight: 10,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: C.line,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iso: { fontSize: 13, letterSpacing: 0.2, color: C.muted },
  prefix: { fontSize: 16, color: C.fg },
  phoneInput: {
    flex: 1,
    minHeight: FIELD_H - 2,
    fontSize: fontSize(16),
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.fg,
  },
  primary: {
    width: "100%",
    minHeight: PRIMARY_H,
    borderRadius: PRIMARY_RADIUS,
    backgroundColor: C.fg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 44,
  },
  primaryArrow: {
    position: "absolute",
    right: 18,
  },
  primaryText: {
    fontSize: fontSize(16),
    textAlign: "center",
    color: C.onAccent,
  },
  secondary: {
    width: "100%",
    minHeight: SECONDARY_H,
    borderRadius: PRIMARY_RADIUS,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  secondaryText: {
    fontSize: fontSize(15),
    textAlign: "center",
    flexShrink: 1,
    color: C.fg,
  },
  dimmed: { opacity: 0.55 },
  textBtn: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  textBtnLabel: {
    fontSize: fontSize(15),
    textAlign: "center",
    color: C.fg,
    textDecorationLine: "underline",
  },
  error: {
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    textAlign: "center",
    color: C.destructive,
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 2,
  },
  orLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: C.line,
  },
  orText: {
    fontSize: 13,
    color: C.muted,
  },
  legal: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 4,
    color: C.muted,
  },
  legalLink: {
    fontSize: 12,
    lineHeight: 18,
    color: C.accent,
    textDecorationLine: "underline",
  },
  invite: {
    gap: 8,
  },
});
