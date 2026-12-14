import { useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { SAFE_BOTTOM_MIN } from "../../lib/safe-area";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { FlagUzbekistan } from "../profile/LanguageFlags";
import { NativeBackButton } from "../ui/NativeBackButton";
import { fontSize, IS_TINY_DEVICE, moderateScale, scale, useResponsive, verticalScale } from "../../utils/responsive";

const AUTH_HEADER_H = 60;
const FIELD_H = 62;
const PRIMARY_H = 58;
const SECONDARY_H = 56;
const RADIUS = moderateScale(20);
const PRIMARY_RADIUS = moderateScale(28);
const LOGO_W = 136;
const FLAG_W = scale(26);
const FLAG_H = verticalScale(19);
const LOGO_H = Math.round((LOGO_W * 89) / 359);
const WORDMARK = require("../../../assets/brand/mysaloon-wordmark-on-light.png");

function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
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

/** Kirish ekranidagi forma — markazdan biroz pastda, balandlikka moslashadi. */
export function useAuthLandingTopInset(): number {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { isSmall } = useResponsive();
  const isTiny = IS_TINY_DEVICE || height < 640;

  return useMemo(() => {
    const legalBlock = isTiny ? 64 : isSmall ? 72 : 80;
    const chrome = insets.top + insets.bottom + AUTH_HEADER_H + legalBlock + verticalScale(32);
    const usable = Math.max(260, height - chrome);
    const ratio = isTiny ? 0.07 : isSmall ? 0.09 : 0.11;
    const headlineLift = verticalScale(isTiny ? 14 : isSmall ? 22 : 26);
    const offset = verticalScale(6) + Math.round(usable * ratio);
    return Math.max(verticalScale(2), offset - headlineLift);
  }, [height, insets.bottom, insets.top, isSmall, isTiny]);
}

/** Landing: header yo‘q — usable balandlik (safe area + home indicator). */
export function useAuthLandingShellMinHeight(): number {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const bottomPad = Math.max(insets.bottom, SAFE_BOTTOM_MIN);
    return Math.max(0, height - insets.top - bottomPad - verticalScale(8));
  }, [height, insets.bottom, insets.top]);
}

/** OTP / parol / ro‘yxatdan o‘tish — forma biroz pastda, flex asosida. */
export function useAuthEditorialTopInset(): number {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { isSmall } = useResponsive();
  const isTiny = IS_TINY_DEVICE || height < 640;

  return useMemo(() => {
    const chrome = insets.top + insets.bottom + AUTH_HEADER_H + verticalScale(40);
    const usable = Math.max(220, height - chrome);
    const ratio = isTiny ? 0.055 : isSmall ? 0.075 : 0.095;
    return verticalScale(8) + Math.round(usable * ratio);
  }, [height, insets.bottom, insets.top, isSmall, isTiny]);
}

/** Editorial: AuthHeader balandligi hisobga olinadi. */
export function useAuthEditorialShellMinHeight(): number {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const bottomPad = Math.max(insets.bottom, SAFE_BOTTOM_MIN);
    return Math.max(0, height - insets.top - bottomPad - AUTH_HEADER_H);
  }, [height, insets.bottom, insets.top]);
}

export function AuthScreenContainer({
  landing,
  editorial,
  flushLegalBottom,
  onBack,
  children,
}: {
  /** Kirish bosqichi: brand content ichida; header logo yashiriladi. */
  landing?: boolean;
  /** OTP / parol / ro‘yxatdan o‘tish editorial layout. */
  editorial?: boolean;
  /** Ro‘yxatdan o‘tish: huquqiy matn safe area ustida, ortiqcha scroll pastki bo‘shliqsiz. */
  flushLegalBottom?: boolean;
  onBack?: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { isSmall } = useResponsive();
  const bottomPad = Math.max(insets.bottom, SAFE_BOTTOM_MIN);
  const editorialShellMin = useAuthEditorialShellMinHeight();
  const landingShellMin = useAuthLandingShellMinHeight();
  const shellMin = landing ? landingShellMin : editorial ? editorialShellMin : undefined;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: C.bg }]}
      behavior={Platform.OS === "android" ? undefined : "padding"}
    >
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <View style={[styles.frame, { paddingBottom: bottomPad }]}>
          {landing ? null : <AuthHeader onBack={onBack} />}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              (landing || editorial) && styles.scrollContentLanding,
              shellMin != null ? { minHeight: shellMin } : null,
              {
                paddingTop: landing ? verticalScale(8) : editorial ? 0 : isSmall ? 20 : 32,
                paddingBottom: landing || flushLegalBottom ? 0 : isSmall ? 8 : 12,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
            showsVerticalScrollIndicator={false}
            bounces={!landing}
          >
            {children}
          </ScrollView>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function AuthHeader({ onBack }: { onBack?: () => void }) {
  const { t } = useTranslation();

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
      {onBack ? (
        <View style={styles.headerBar}>
          <NativeBackButton
            onPress={onBack}
            accessibilityLabel={t("common.back")}
            color={C.fg}
            backgroundColor={C.bg}
          />
        </View>
      ) : null}
    </View>
  );
}

export function AuthEditorialStage({
  children,
  centered,
}: {
  children: ReactNode;
  /** OTP kabi ekranlar — gorizontal markaz, vertikal biroz pastda. */
  centered?: boolean;
}) {
  const topInset = useAuthEditorialTopInset();
  const { height } = useWindowDimensions();
  const nudgeBelowCenter = useMemo(
    () => verticalScale(height < 640 ? 12 : 20),
    [height],
  );
  return (
    <View
      style={[
        styles.editorialStage,
        centered
          ? {
              flexGrow: 1,
              justifyContent: "center",
              paddingTop: nudgeBelowCenter,
              paddingBottom: nudgeBelowCenter,
            }
          : { paddingTop: topInset },
        centered ? styles.editorialStageCentered : null,
      ]}
    >
      {children}
    </View>
  );
}

/** Forma + ixtiyoriy footer. `centerContent` — landing: asosiy guruh vertikal markazda. */
export function AuthFormShell({
  minHeight,
  topInset,
  footer,
  children,
  centerContent,
}: {
  minHeight: number;
  topInset: number;
  footer?: ReactNode;
  children: ReactNode;
  /** Landing: body flex-grow + center; footer pastga. */
  centerContent?: boolean;
}) {
  return (
    <View style={[styles.formShell, centerContent && styles.formShellCentered, { minHeight }]}>
      <View
        style={[
          styles.formShellBody,
          centerContent ? styles.formShellBodyCentered : { paddingTop: topInset },
        ]}
      >
        {children}
      </View>
      {footer ? (
        <>
          {centerContent ? null : <View style={styles.formShellSpacer} />}
          <View style={styles.formShellFooter}>{footer}</View>
        </>
      ) : null}
    </View>
  );
}

export function AuthTermsCheckbox({
  checked,
  onToggle,
}: {
  checked: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={t("auth.signupAgree")}
      onPress={onToggle}
      style={({ pressed }) => [
        styles.checkRow,
        Platform.OS === "web" ? styles.checkRowNoOutline : null,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.check, checked && styles.checkOn]}>
        {checked ? <Ionicons name="checkmark" size={16} color={C.onAccent} /> : null}
      </View>
      <Text maxFontSizeMultiplier={1.4} style={[styles.checkLabel, { fontWeight: "400" }]}>
        {t("auth.signupAgree")}
      </Text>
    </Pressable>
  );
}

export function AuthTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return <AuthHeading title={title} subtitle={subtitle} variant="landing" />;
}

export function AuthHeading({
  title,
  subtitle,
  variant = "editorial",
  align = "left",
}: {
  title: string;
  subtitle?: string;
  variant?: "landing" | "editorial";
  align?: "left" | "center";
}) {
  const { isSmall } = useResponsive();
  const editorial = variant === "editorial";
  const centered = align === "center";

  return (
    <View style={[styles.titleBlock, centered && styles.titleBlockCenter]}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.35}
        style={[
          editorial ? styles.editorialTitle : styles.title,
          isSmall && (editorial ? styles.editorialTitleSmall : styles.titleSmall),
          centered && styles.textCenter,
        ]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text
          maxFontSizeMultiplier={1.45}
          style={[
            styles.subtitle,
            centered && styles.textCenter,
            { fontWeight: "400" },
          ]}
        >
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

export function AuthLabeledTextField(props: FieldProps) {
  return (
    <View style={styles.labeledField}>
      <Text maxFontSizeMultiplier={1.3} style={[styles.fieldLabel, { fontWeight: "500" }]}>
        {props.label}
      </Text>
      <AuthField {...props} />
    </View>
  );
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

export function AuthLabeledPhoneInput({
  label,
  value,
  onChangeText,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.labeledField}>
      <Text maxFontSizeMultiplier={1.3} style={[styles.fieldLabel, { fontWeight: "500" }]}>
        {label}
      </Text>
      <AuthPhoneInput value={value} onChangeText={onChangeText} />
    </View>
  );
}

export function AuthPhoneInput({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.phone, focused && styles.fieldFocused]}>
      <View
        accessibilityLabel={t("auth.countryUz")}
        importantForAccessibility="yes"
        style={styles.country}
      >
        <FlagUzbekistan width={FLAG_W} height={FLAG_H} />
        <Text maxFontSizeMultiplier={1.3} style={[styles.prefix, { fontWeight: "600" }]}>
          +998
        </Text>
      </View>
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
  showArrow = true,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  showArrow?: boolean;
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
          {showArrow ? (
            <View style={styles.primaryArrow} pointerEvents="none">
              <Ionicons name="arrow-forward" size={22} color={C.onAccent} />
            </View>
          ) : null}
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
  return <AuthTextLink label={label} onPress={onPress} disabled={disabled} />;
}

export const AuthTextLink = AuthTextButton;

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

export const ConsentText = AuthLegal;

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
  safe: { flex: 1, width: "100%" },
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
    height: AUTH_HEADER_H,
    marginHorizontal: -24,
    position: "relative",
    justifyContent: "center",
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
  headerBar: {
    width: "100%",
    paddingHorizontal: 24,
    zIndex: 1,
    alignItems: "flex-start",
  },
  logo: {
    width: LOGO_W,
    height: LOGO_H,
  },
  editorialStage: {
    width: "100%",
    flexGrow: 1,
    gap: 18,
  },
  editorialStageCentered: {
    alignItems: "center",
  },
  formShell: {
    width: "100%",
    flexGrow: 1,
    justifyContent: "space-between",
  },
  formShellCentered: {
    flexGrow: 1,
    flexShrink: 1,
    alignSelf: "stretch",
    justifyContent: "space-between",
  },
  formShellBody: {
    width: "100%",
    gap: 18,
  },
  formShellBodyCentered: {
    flexGrow: 1,
    flexShrink: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    gap: 0,
  },
  formShellSpacer: {
    width: "100%",
    flexGrow: 1,
    flexShrink: 1,
    minHeight: verticalScale(12),
  },
  formShellFooter: {
    width: "100%",
    flexShrink: 0,
    alignItems: "center",
    gap: verticalScale(12),
    paddingTop: verticalScale(8),
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: scale(12),
    minHeight: scale(48),
  },
  check: {
    width: scale(24),
    height: scale(24),
    borderRadius: moderateScale(7),
    borderWidth: 1.5,
    borderColor: C.fg,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: {
    backgroundColor: C.fg,
  },
  checkRowNoOutline: {
    outlineWidth: 0,
  },
  checkLabel: {
    flex: 1,
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: C.fg,
  },
  titleBlock: {
    gap: 10,
    width: "100%",
  },
  titleBlockCenter: {
    alignItems: "center",
  },
  textCenter: {
    textAlign: "center",
  },
  editorialTitle: {
    fontSize: fontSize(36),
    lineHeight: fontSize(42),
    letterSpacing: -0.8,
    color: C.fg,
    fontWeight: "700",
  },
  editorialTitleSmall: {
    fontSize: fontSize(32),
    lineHeight: fontSize(38),
  },
  labeledField: {
    width: "100%",
    gap: 8,
  },
  fieldLabel: {
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: C.fg,
  },
  title: {
    fontSize: fontSize(34),
    lineHeight: fontSize(40),
    letterSpacing: -0.7,
    color: C.fg,
    textAlign: "left",
    fontWeight: "700",
  },
  pressed: { opacity: 0.92 },
  titleSmall: {
    fontSize: fontSize(30),
    lineHeight: fontSize(36),
  },
  subtitle: {
    fontSize: fontSize(16),
    lineHeight: fontSize(24),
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
    fontSize: fontSize(17),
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
    paddingLeft: 16,
    paddingRight: 12,
    borderRightWidth: 1,
    borderRightColor: C.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  prefix: { fontSize: fontSize(17), color: C.fg },
  phoneInput: {
    flex: 1,
    minHeight: FIELD_H - 2,
    fontSize: fontSize(17),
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
    fontSize: fontSize(17),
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
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  secondaryText: {
    fontSize: fontSize(16),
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
    marginVertical: 6,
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
    fontSize: fontSize(12),
    lineHeight: fontSize(18),
    textAlign: "center",
    color: C.muted,
  },
  legalLink: {
    fontSize: fontSize(12),
    lineHeight: fontSize(18),
    color: C.accent,
    textDecorationLine: "underline",
  },
  invite: {
    gap: 10,
    width: "100%",
  },
});
