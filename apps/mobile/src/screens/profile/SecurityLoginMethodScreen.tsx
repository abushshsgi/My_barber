import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { sendEmailVerificationCode, verifyEmailCode } from "../../api/user";
import { useAuth } from "../../auth/AuthContext";
import {
  SecurityButton,
  SecurityDivider,
  SecurityGroup,
  SecurityIntro,
  SecurityNotice,
  SecurityRow,
  SecuritySectionLabel,
  useSecurityTheme,
} from "../../components/security/SecurityKit";
import { AppText } from "../../components/ui/AppText";
import { NativeStackScrollBody } from "../../components/ui/NativeStackScrollBody";
import { SettingsNavigationHeader } from "../../components/ui/SettingsNavigationHeader";
import { cleanApiError } from "../../lib/session-device";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import { INTER_FONT } from "../../theme/app-font";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "SecurityLoginMethod">;

type Notice = { tone: "success" | "error"; text: string } | null;

const EMAIL_CODE_LENGTH = 6;

export function SecurityLoginMethodScreen({ navigation }: Props) {
  const t = useSecurityTheme();
  const { user, refreshMe } = useAuth();
  const isGoogle = Boolean(user) && (user?.sign_in_method === "google" || !user?.phone);
  const verifiedEmail = user?.email_verified ? user.display_email || user.email || "" : "";

  const [emailDraft, setEmailDraft] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState<Notice>(null);

  const runEmail = async (fn: () => Promise<void>) => {
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      await fn();
    } catch (e) {
      setEmailNotice({ tone: "error", text: cleanApiError(e) });
    } finally {
      setEmailBusy(false);
    }
  };

  const inputStyle = [
    styles.input,
    { borderColor: t.border, color: t.pal.fg, backgroundColor: t.bg },
  ];

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <SettingsNavigationHeader
        title="Kirish usuli"
        onBack={() => navigation.goBack()}
        backgroundColor={t.bg}
      />
      <NativeStackScrollBody contentContainerStyle={styles.content}>
        <SecurityIntro>Hisobingizga qaysi usul bilan kirishingiz.</SecurityIntro>

        <SecuritySectionLabel>Joriy usul</SecuritySectionLabel>
        <SecurityGroup>
          {isGoogle ? (
            <SecurityRow icon="globe" title="Google" description="Google hisobi orqali kirasiz" />
          ) : (
            <SecurityRow
              icon="smartphone"
              title="Telefon raqam"
              description={user?.phone ? `${user.phone} · Tasdiqlangan` : null}
            />
          )}
          <SecurityDivider />
          <SecurityRow
            icon="mail"
            title="Email"
            description={verifiedEmail ? `${verifiedEmail} · Tasdiqlangan` : "Tasdiqlangan email yo'q"}
          />
        </SecurityGroup>
        {!isGoogle ? (
          <AppText variant="metadata" colorRole="secondary" style={styles.footnote}>
            Telefon raqamni o'zgartirib bo'lmaydi.
          </AppText>
        ) : null}

        <View style={styles.section}>
          <SecuritySectionLabel>{verifiedEmail ? "Emailni almashtirish" : "Email qo'shish"}</SecuritySectionLabel>
          <View style={styles.stack}>
            <AppText variant="metadata" colorRole="secondary">
              Tasdiqlangan email bilan ham shu hisobga kirishingiz mumkin: kirish oynasida «Email orqali
              davom etish»ni tanlang.
            </AppText>
            <TextInput
              value={emailDraft}
              onChangeText={(v) => {
                setEmailDraft(v);
                if (sentTo) {
                  setSentTo(null);
                  setEmailCode("");
                }
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              placeholder="email@misol.uz"
              placeholderTextColor={t.pal.muted}
              accessibilityLabel="Email manzil"
              style={inputStyle}
            />
            {!sentTo ? (
              <SecurityButton
                label="Tasdiq kodini yuborish"
                loading={emailBusy}
                disabled={!emailDraft.trim().includes("@")}
                onPress={() =>
                  void runEmail(async () => {
                    const target = emailDraft.trim();
                    const res = await sendEmailVerificationCode(target);
                    setSentTo(res.email || target);
                    setEmailCode("");
                    setEmailNotice({ tone: "success", text: res.detail });
                  })
                }
              />
            ) : (
              <>
                <TextInput
                  value={emailCode}
                  onChangeText={(v) => setEmailCode(v.replace(/\D/g, "").slice(0, EMAIL_CODE_LENGTH))}
                  keyboardType="number-pad"
                  maxLength={EMAIL_CODE_LENGTH}
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  placeholder="000000"
                  placeholderTextColor={t.pal.muted}
                  accessibilityLabel="Email tasdiq kodi"
                  style={[inputStyle, styles.codeInput]}
                />
                <SecurityButton
                  label="Emailni tasdiqlash"
                  loading={emailBusy}
                  disabled={emailCode.length !== EMAIL_CODE_LENGTH}
                  onPress={() =>
                    void runEmail(async () => {
                      const res = await verifyEmailCode(emailCode);
                      await refreshMe();
                      setEmailDraft("");
                      setEmailCode("");
                      setSentTo(null);
                      setEmailNotice({ tone: "success", text: res.detail });
                    })
                  }
                />
              </>
            )}
            {emailNotice ? (
              <SecurityNotice tone={emailNotice.tone}>{emailNotice.text}</SecurityNotice>
            ) : null}
          </View>
        </View>
      </NativeStackScrollBody>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  content: {
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(4),
    paddingBottom: verticalScale(48),
  },
  footnote: { marginTop: verticalScale(8), marginLeft: scale(4) },
  section: { marginTop: verticalScale(28) },
  stack: { gap: verticalScale(12) },
  input: {
    borderWidth: 1,
    borderRadius: moderateScale(12),
    minHeight: 50,
    paddingHorizontal: scale(14),
    fontFamily: INTER_FONT[400],
    fontSize: fontSize(16),
  },
  codeInput: { letterSpacing: 6, fontFamily: INTER_FONT[600] },
});
