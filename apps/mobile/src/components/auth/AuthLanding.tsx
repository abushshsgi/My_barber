import { type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, IS_TINY_DEVICE, moderateScale, verticalScale } from "../../utils/responsive";
import {
  AuthDivider,
  AuthErrorText,
  AuthFooter,
  AuthFormShell,
  AuthInlineLink,
  AuthInviteField,
  GoogleMark,
} from "./AuthControls";

const LOGO_W = 148;
const LOGO_H = Math.round((LOGO_W * 89) / 359);
const WORDMARK = require("../../../assets/brand/mysaloon-wordmark-on-light.png");
const PROVIDER_H = 54;
const PROVIDER_RADIUS = moderateScale(28);
const CONTENT_MAX_W = 420;

export type AuthProviderId = "telegram" | "email" | "google";

export type AuthProviderItem = {
  id: AuthProviderId;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
};

/** Landing brand mark — centered inside the main content group. */
export function AuthBrand() {
  return (
    <View style={styles.brand} accessibilityRole="image" accessibilityLabel="MySaloon">
      <Image source={WORDMARK} resizeMode="contain" style={styles.brandLogo} />
    </View>
  );
}

/** Welcome heading + subtitle for the login landing. */
export function AuthWelcomeHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { height } = useWindowDimensions();
  const compact = IS_TINY_DEVICE || height < 640;

  return (
    <View style={styles.welcome}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.35}
        style={[styles.welcomeTitle, compact && styles.welcomeTitleCompact, { fontWeight: "700" }]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text
          maxFontSizeMultiplier={1.45}
          style={[styles.welcomeSub, { fontWeight: "400" }]}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

/** Shared provider CTA — Telegram / Email / Google variants. */
export function AuthProviderButton({
  label,
  onPress,
  loading,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const blocked = Boolean(disabled || loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: Boolean(loading) }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.providerBtn,
        blocked && styles.dimmed,
        pressed && !blocked && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={C.fg} />
      ) : (
        <>
          {icon ? <View style={styles.providerIcon}>{icon}</View> : null}
          <Text
            maxFontSizeMultiplier={1.3}
            numberOfLines={2}
            style={[styles.providerLabel, { fontWeight: "500" }]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function AuthProviderList({
  providers,
  emptyMessage,
}: {
  providers: AuthProviderItem[];
  emptyMessage?: string | null;
}) {
  if (!providers.length) {
    return emptyMessage ? <AuthErrorText message={emptyMessage} /> : null;
  }

  return (
    <View style={styles.providerList}>
      {providers.map((item) => (
        <AuthProviderButton
          key={item.id}
          label={item.label}
          onPress={item.onPress}
          loading={item.loading}
          disabled={item.disabled}
          icon={
            item.icon ??
            (item.id === "telegram" ? (
              <Ionicons name="paper-plane-outline" size={21} color={C.fg} />
            ) : item.id === "email" ? (
              <Ionicons name="mail-outline" size={21} color={C.fg} />
            ) : (
              <GoogleMark />
            ))
          }
        />
      ))}
    </View>
  );
}

export function AuthAlternativeLogin({
  passwordLabel,
  onPassword,
  registerLabel,
  onRegister,
}: {
  passwordLabel: string;
  onPassword: () => void;
  registerLabel?: string;
  onRegister?: () => void;
}) {
  return (
    <View style={styles.altLinks}>
      <AuthInlineLink label={passwordLabel} onPress={onPassword} />
      {registerLabel && onRegister ? (
        <AuthInlineLink label={registerLabel} onPress={onRegister} />
      ) : null}
    </View>
  );
}

export function AuthLegalFooter({
  onTerms,
  onPrivacy,
  invite,
}: {
  onTerms: () => void;
  onPrivacy: () => void;
  invite?: ReactNode;
}) {
  return (
    <View style={styles.legalFooter}>
      {invite}
      <AuthFooter onTerms={onTerms} onPrivacy={onPrivacy} />
    </View>
  );
}

/** Full landing composition — vertically centered methods, legal anchored below. */
export function AuthLandingView({
  title,
  subtitle,
  providers,
  methodsUnavailable,
  passwordLabel,
  onPassword,
  registerLabel,
  onRegister,
  inviteOpen,
  onInviteToggle,
  referralCode,
  onReferralChange,
  onTerms,
  onPrivacy,
}: {
  title: string;
  subtitle: string;
  providers: AuthProviderItem[];
  methodsUnavailable?: string | null;
  passwordLabel: string;
  onPassword: () => void;
  registerLabel: string;
  onRegister: () => void;
  inviteOpen: boolean;
  onInviteToggle: () => void;
  referralCode: string;
  onReferralChange: (value: string) => void;
  onTerms: () => void;
  onPrivacy: () => void;
}) {
  const { height } = useWindowDimensions();
  const compact = IS_TINY_DEVICE || height < 640;

  return (
    <AuthFormShell
      minHeight={0}
      topInset={0}
      centerContent
      footer={
        <AuthLegalFooter
          onTerms={onTerms}
          onPrivacy={onPrivacy}
          invite={
            <AuthInviteField
              open={inviteOpen}
              onToggle={onInviteToggle}
              value={referralCode}
              onChangeText={onReferralChange}
            />
          }
        />
      }
    >
      <View style={[styles.mainGroup, compact && styles.mainGroupCompact]}>
        <AuthBrand />
        <AuthWelcomeHeader title={title} subtitle={subtitle} />
        <AuthProviderList
          providers={providers}
          emptyMessage={methodsUnavailable}
        />
        <AuthDivider />
        <AuthAlternativeLogin
          passwordLabel={passwordLabel}
          onPassword={onPassword}
          registerLabel={registerLabel}
          onRegister={onRegister}
        />
      </View>
    </AuthFormShell>
  );
}

const styles = StyleSheet.create({
  brand: {
    width: "100%",
    alignItems: "center",
    marginBottom: verticalScale(4),
  },
  brandLogo: {
    width: LOGO_W,
    height: LOGO_H,
  },
  welcome: {
    width: "100%",
    alignItems: "center",
    gap: 10,
    marginBottom: verticalScale(4),
  },
  welcomeTitle: {
    fontSize: fontSize(31),
    lineHeight: fontSize(38),
    letterSpacing: -0.6,
    color: C.fg,
    textAlign: "center",
  },
  welcomeTitleCompact: {
    fontSize: fontSize(28),
    lineHeight: fontSize(34),
  },
  welcomeSub: {
    fontSize: fontSize(15),
    lineHeight: fontSize(22),
    color: C.muted,
    textAlign: "center",
    maxWidth: 340,
  },
  providerList: {
    width: "100%",
    gap: 14,
  },
  providerBtn: {
    width: "100%",
    minHeight: PROVIDER_H,
    borderRadius: PROVIDER_RADIUS,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  providerIcon: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  providerLabel: {
    fontSize: fontSize(15),
    lineHeight: fontSize(20),
    textAlign: "center",
    flexShrink: 1,
    color: C.fg,
  },
  dimmed: { opacity: 0.55 },
  pressed: { opacity: 0.9 },
  altLinks: {
    width: "100%",
    alignItems: "center",
    gap: 4,
  },
  legalFooter: {
    width: "100%",
    alignItems: "center",
    gap: verticalScale(12),
  },
  mainGroup: {
    width: "100%",
    maxWidth: CONTENT_MAX_W,
    alignSelf: "center",
    alignItems: "center",
    gap: 16,
  },
  mainGroupCompact: {
    gap: 12,
  },
});
