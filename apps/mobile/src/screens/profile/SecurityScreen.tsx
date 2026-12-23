import type { IoniconName } from "../../lib/ionicon-types";
import { useTranslation } from "react-i18next";
import { DynamicAppIcon as Ionicons } from "../../components/ui/DynamicAppIcon";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { revokeOtherSessions } from "../../api/sessions";
import {
  changeAccountPhone,
  reverifyAccount,
  sendPhoneCode,
} from "../../api/auth";
import { sendEmailVerificationCode, verifyEmailCode } from "../../api/user";
import { NativeHeader } from "../../components/ui/NativeHeader";
import { DEFAULT_OTP_LENGTH, normalizeOtpLength } from "../../auth/otp";
import { useAuth } from "../../auth/AuthContext";
import { OtpCodeField } from "../../components/auth/OtpCodeField";
import { useProfileData } from "../../hooks/useProfileData";
import { useShellTheme } from "../../lib/useShellTheme";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "Security">;

export function SecurityScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const data = useProfileData();
  const pal = useShellTheme();
  const auth = useAuth();
  const [reauthPassword, setReauthPassword] = useState("");
  const [nextPhone, setNextPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneOtpLength, setPhoneOtpLength] = useState(DEFAULT_OTP_LENGTH);
  const [emailDraft, setEmailDraft] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const hasPassword = Boolean(data.user?.has_password);
  const isGoogle = Boolean(data.user) && (data.user?.sign_in_method === "google" || !data.user?.phone);

  return (
    <View style={[styles.root, { backgroundColor: pal.bg }]}>
      <StatusBar style={pal.status} />
      <NativeHeader title={t("profile.security")} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
      <View style={[styles.card, { backgroundColor: pal.card, borderColor: pal.border }]}>
        {isGoogle ? (
          <SecRow
            pal={pal}
            icon="logo-google"
            title={t("profile.googleAccount")}
            subtitle={t("profile.googleAccountSub")}
          />
        ) : (
          <SecRow
            pal={pal}
            icon="key"
            title={t("profile.password")}
            subtitle={
              hasPassword
                ? t("profile.passwordSaved")
                : t("profile.setPasswordHint")
            }
            action={hasPassword ? t("profile.change") : t("profile.add")}
            onAction={() => navigation.navigate("SecurityPassword")}
          />
        )}
        <SecRow
          pal={pal}
          icon={isGoogle ? "mail-outline" : "phone-portrait"}
          title={t("profile.signInMethod")}
          subtitle={isGoogle ? "Google" : t("profile.phoneVerified")}
        />
        <SecRow
          pal={pal}
          icon="laptop-outline"
          title={t("profile.sessions")}
          subtitle={t("profile.sessionsSub")}
          action={t("profile.manage")}
          onAction={() => navigation.navigate("SecuritySessions")}
          last
        />
      </View>
      <View style={[styles.card, { backgroundColor: pal.card, borderColor: pal.border }]}>
        <Text style={[styles.title, { color: pal.fg }]}>{t("profile.signInMethod")}</Text>
        <Text style={[styles.sub, { color: pal.muted }]}>
          {[
            data.user?.phone ? t("profile.phoneVerified") : null,
            data.user?.email_verified ? data.user.display_email || data.user.email : null,
            data.user?.sign_in_method === "google" ? "Google" : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <TextInput
          value={reauthPassword}
          onChangeText={setReauthPassword}
          secureTextEntry
          placeholder={t("profile.password")}
          placeholderTextColor={pal.muted}
          style={[styles.input, { color: pal.fg, borderColor: pal.border }]}
        />
        <Pressable
          onPress={() => {
            void reverifyAccount({ password: reauthPassword })
              .then((res) => setNotice(res.detail))
              .catch((err: Error) => setNotice(err.message));
          }}
        >
          <Text style={[styles.action, { color: pal.accent }]}>{t("auth.verify")}</Text>
        </Pressable>
        <TextInput
          value={nextPhone}
          onChangeText={setNextPhone}
          keyboardType="phone-pad"
          placeholder="+998"
          placeholderTextColor={pal.muted}
          style={[styles.input, { color: pal.fg, borderColor: pal.border }]}
        />
        <Pressable
          onPress={() => {
            void sendPhoneCode(nextPhone, "login")
              .then((res) => {
                setPhoneOtpLength(normalizeOtpLength(res.code_length));
                setPhoneCode("");
                setNotice(res.detail);
              })
              .catch((err: Error) => setNotice(err.message));
          }}
        >
          <Text style={[styles.action, { color: pal.accent }]}>{t("auth.sendCode")}</Text>
        </Pressable>
        <View style={styles.otpWrap}>
          <OtpCodeField
            value={phoneCode}
            onChange={setPhoneCode}
            length={phoneOtpLength}
            label={t("auth.otpTitle")}
            autoFocus={false}
          />
        </View>
        <Pressable
          onPress={() => {
            void changeAccountPhone(nextPhone, phoneCode)
              .then(async (res) => {
                setNotice(res.detail);
                await auth.refreshMe();
                data.refresh();
              })
              .catch((err: Error) => setNotice(err.message));
          }}
        >
          <Text style={[styles.action, { color: pal.accent }]}>{t("profile.change")}</Text>
        </Pressable>
        <TextInput
          value={emailDraft}
          onChangeText={setEmailDraft}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="email"
          placeholderTextColor={pal.muted}
          style={[styles.input, { color: pal.fg, borderColor: pal.border }]}
        />
        <Pressable
          onPress={() => {
            void sendEmailVerificationCode(emailDraft)
              .then((res) => setNotice(res.detail))
              .catch((err: Error) => setNotice(err.message));
          }}
        >
          <Text style={[styles.action, { color: pal.accent }]}>{t("auth.email")}</Text>
        </Pressable>
        <TextInput
          value={emailCode}
          onChangeText={setEmailCode}
          keyboardType="number-pad"
          maxLength={6}
          placeholder="000000"
          placeholderTextColor={pal.muted}
          style={[styles.input, { color: pal.fg, borderColor: pal.border }]}
        />
        <Pressable
          onPress={() => {
            void verifyEmailCode(emailCode)
              .then(async (res) => {
                setNotice(res.detail);
                await auth.refreshMe();
                data.refresh();
              })
              .catch((err: Error) => setNotice(err.message));
          }}
        >
          <Text style={[styles.action, { color: pal.accent }]}>{t("auth.verify")}</Text>
        </Pressable>
        {notice ? <Text style={[styles.sub, { color: pal.muted }]}>{notice}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("profile.sessions")}
          onPress={() => {
            void revokeOtherSessions()
              .then(() => setNotice(t("profile.sessionsSub")))
              .catch((err: Error) => setNotice(err.message));
          }}
        >
          <Text style={[styles.action, { color: pal.accent }]}>{t("profile.sessions")}</Text>
        </Pressable>
      </View>
      </ScrollView>
    </View>
  );
}

function SecRow({
  pal,
  icon,
  title,
  subtitle,
  action,
  onAction,
  last,
}: {
  pal: ReturnType<typeof useShellTheme>;
  icon: IoniconName;
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
  last?: boolean;
}) {
  return (
    <View
      style={[styles.row, !last && styles.border, !last && { borderBottomColor: pal.border }]}
    >
      <View style={[styles.iconTile, { backgroundColor: pal.iconTile }]}>
        <Ionicons name={icon} size={18} color={pal.fg} />
      </View>
      <View style={styles.main}>
        <Text style={[styles.title, { color: pal.fg, fontFamily: pal.font.fontFamily }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.sub, { color: pal.muted, fontFamily: pal.font.fontFamily }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={[styles.action, { color: pal.accent, fontFamily: pal.font.fontFamily }]}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: verticalScale(32) },
  card: {
    marginHorizontal: scale(16),
    marginTop: verticalScale(8),
    borderRadius: moderateScale(18),
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    shadowOpacity: 0,
    elevation: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: moderateScale(14),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(16),
  },
  border: { borderBottomWidth: StyleSheet.hairlineWidth },
  iconTile: {
    width: scale(34),
    height: scale(34),
    borderRadius: moderateScale(10),
    alignItems: "center",
    justifyContent: "center",
  },
  main: { flex: 1 },
  title: { fontSize: fontSize(16), fontWeight: "700" },
  sub: { marginTop: verticalScale(4), fontSize: fontSize(13), lineHeight: fontSize(18) },
  action: { fontSize: fontSize(13), fontWeight: "600", marginTop: verticalScale(2) },
  input: {
    marginTop: verticalScale(10),
    height: verticalScale(54),
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: moderateScale(16),
    paddingHorizontal: scale(14),
  },
  otpWrap: {
    marginTop: verticalScale(12),
    marginBottom: verticalScale(4),
  },
});
