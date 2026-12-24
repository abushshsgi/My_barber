import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { changePassword, setPassword } from "../../api/auth";
import { useAuth } from "../../auth/AuthContext";
import {
  PasswordField,
  SecurityButton,
  SecurityIntro,
  SecurityNotice,
  useSecurityTheme,
} from "../../components/security/SecurityKit";
import { AppIcon } from "../../components/ui/AppIcon";
import { AppText } from "../../components/ui/AppText";
import { NativeStackScrollBody } from "../../components/ui/NativeStackScrollBody";
import { SettingsNavigationHeader } from "../../components/ui/SettingsNavigationHeader";
import {
  PASSWORD_MIN_LENGTH,
  validatePasswordForm,
  type PasswordFormErrors as Errors,
} from "../../lib/password-rules";
import { cleanApiError } from "../../lib/session-device";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import { scale, verticalScale } from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "SecurityPassword">;

export function SecurityPasswordScreen({ navigation }: Props) {
  const t = useSecurityTheme();
  const { user, refreshMe } = useAuth();
  const hasPassword = Boolean(user?.has_password);
  const isGoogle = Boolean(user) && (user?.sign_in_method === "google" || !user?.phone);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const nextRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const localErrors = validatePasswordForm({
    requireCurrent: hasPassword,
    current,
    next,
    confirm,
  });
  const errors: Errors = submitted ? { ...localErrors, ...serverErrors } : serverErrors;
  const lengthOk = next.trim().length >= PASSWORD_MIN_LENGTH;
  const matchOk = Boolean(confirm) && next.trim() === confirm.trim();

  const clearFeedback = () => {
    setFailure(null);
    setSuccess(null);
    setServerErrors({});
  };

  const submit = async () => {
    setSubmitted(true);
    clearFeedback();
    if (Object.keys(localErrors).length > 0) return;
    setBusy(true);
    try {
      if (hasPassword) {
        await changePassword(current, next.trim());
        setSuccess("Parol yangilandi. Boshqa qurilmalardagi sessiyalar yakunlandi.");
      } else {
        await setPassword(next.trim());
        setSuccess("Parol o'rnatildi. Endi telefon raqam va shu parol bilan kirishingiz mumkin.");
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      setSubmitted(false);
      await refreshMe();
    } catch (e) {
      const message = cleanApiError(e, "Parolni saqlab bo'lmadi.");
      if (/joriy parol/i.test(message)) setServerErrors({ current: message });
      else setFailure(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <SettingsNavigationHeader title="Parol" onBack={() => navigation.goBack()} backgroundColor={t.bg} />
      <NativeStackScrollBody contentContainerStyle={styles.content}>
        {isGoogle ? (
          <>
            <SecurityIntro>Hisobingizga Google orqali kirasiz.</SecurityIntro>
            <SecurityNotice tone="info">
              Google hisobida parol ishlatilmaydi. Parol faqat telefon raqam bilan kiriladigan hisobda
              o'rnatiladi.
            </SecurityNotice>
          </>
        ) : (
          <>
            <SecurityIntro>
              {hasPassword
                ? "Joriy parolni kiriting va yangisini o'rnating."
                : "Parol o'rnating — keyin SMS kodisiz telefon raqam va parol bilan kirasiz."}
            </SecurityIntro>
            <View style={styles.form}>
              {hasPassword ? (
                <PasswordField
                  label="Joriy parol"
                  value={current}
                  onChangeText={(v) => {
                    setCurrent(v);
                    clearFeedback();
                  }}
                  error={errors.current}
                  textContentType="password"
                  autoComplete="current-password"
                  returnKeyType="next"
                  onSubmitEditing={() => nextRef.current?.focus()}
                />
              ) : null}
              <PasswordField
                ref={nextRef}
                label="Yangi parol"
                value={next}
                onChangeText={(v) => {
                  setNext(v);
                  clearFeedback();
                }}
                error={errors.next}
                textContentType="newPassword"
                autoComplete="new-password"
                returnKeyType="next"
                onSubmitEditing={() => confirmRef.current?.focus()}
              />
              <PasswordField
                ref={confirmRef}
                label="Yangi parolni tasdiqlang"
                value={confirm}
                onChangeText={(v) => {
                  setConfirm(v);
                  clearFeedback();
                }}
                error={errors.confirm}
                textContentType="newPassword"
                autoComplete="new-password"
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
              />

              <View style={styles.rules} accessibilityRole="summary">
                <Rule ok={lengthOk} label={`Kamida ${PASSWORD_MIN_LENGTH} belgi`} />
                <Rule ok={matchOk} label="Parollar bir xil" />
              </View>

              {hasPassword ? (
                <AppText variant="metadata" colorRole="secondary">
                  Parol o'zgargach, joriy qurilmadan boshqa barcha sessiyalar yakunlanadi.
                </AppText>
              ) : null}

              {failure ? <SecurityNotice tone="error">{failure}</SecurityNotice> : null}
              {success ? <SecurityNotice tone="success">{success}</SecurityNotice> : null}

              <SecurityButton
                label={hasPassword ? "Parolni yangilash" : "Parolni saqlash"}
                loading={busy}
                onPress={() => void submit()}
              />
            </View>
          </>
        )}
      </NativeStackScrollBody>
    </View>
  );
}

function Rule({ ok, label }: { ok: boolean; label: string }) {
  const t = useSecurityTheme();
  return (
    <View style={styles.rule} accessibilityLabel={`${label}: ${ok ? "bajarildi" : "bajarilmagan"}`}>
      <AppIcon name={ok ? "check" : "closeCircle"} size="inline" color={ok ? t.success : t.pal.muted} />
      <AppText variant="metadata" style={{ color: ok ? t.pal.fg : t.pal.muted }}>
        {label}
      </AppText>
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
  form: { gap: verticalScale(16) },
  rules: { gap: verticalScale(6) },
  rule: { flexDirection: "row", alignItems: "center", gap: scale(8) },
});
