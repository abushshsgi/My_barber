import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import {
  forgotEmailPassword,
  formatUzPhoneDisplay,
  registerWithEmail,
} from "../../api/auth";
import { mapAuthError, readRetryAfter } from "../../auth/auth-errors";
import { isCompleteOtp, OTP_LENGTH } from "../../auth/otp";
import { isCompleteUzPhone, normalizeUzPhone } from "../../auth/phone-format";
import { useAuth } from "../../auth/AuthContext";
import { useGoogleAuth } from "../../auth/GoogleAuthSession";
import { getLastPhone } from "../../auth/storage";
import { PrivacyPolicyView } from "../legal/PrivacyPolicyView";
import { TermsOfUseView } from "../legal/TermsOfUseView";
import { Ionicons } from "@expo/vector-icons";
import { setPendingReferralCode } from "../../lib/referral-storage";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";
import {
  AuthDivider,
  AuthEditorialStage,
  AuthErrorText,
  AuthFooter,
  AuthHeading,
  AuthInlineLink,
  AuthInviteField,
  AuthLabeledPhoneInput,
  AuthLabeledTextField,
  AuthPhoneInput,
  AuthPrimaryButton,
  AuthScreenContainer,
  AuthSecondaryButton,
  AuthTextField,
  AuthTitle,
  GoogleMark,
  useAuthEditorialShellMinHeight,
  useAuthEditorialTopInset,
  useAuthLandingShellMinHeight,
  useAuthLandingTopInset,
} from "./AuthControls";
import { AuthOtpInput } from "./OtpCodeField";

type Step =
  | "landing"
  | "otp"
  | "name"
  | "signup"
  | "password"
  | "email"
  | "email-register"
  | "email-verify"
  | "email-forgot"
  | "notice";

type OtpFrom = "landing" | "signup" | "password";
type PhoneIntent = "login" | "register";

type Props = {
  onExit: () => void;
};

export function AuthFlow({ onExit }: Props) {
  const { t, i18n } = useTranslation();
  const reduced = useReducedMotion();
  const auth = useAuth();
  const google = useGoogleAuth();

  const [step, setStep] = useState<Step>("landing");
  const [otpFrom, setOtpFrom] = useState<OtpFrom>("landing");
  const [intent, setIntent] = useState<PhoneIntent>("login");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState("");
  const [emailName, setEmailName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [legal, setLegal] = useState<"terms" | "privacy" | null>(null);
  const landingTopInset = useAuthLandingTopInset();
  const landingShellMinHeight = useAuthLandingShellMinHeight();
  const signupTopInset = useAuthEditorialTopInset();
  const signupShellMinHeight = useAuthEditorialShellMinHeight();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState({ title: "", body: "" });
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const lock = useRef(false);
  const lastAutoCode = useRef("");

  const showError = error || (step === "landing" ? google.error : null);
  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    void getLastPhone().then((saved) => {
      if (saved) setPhone(formatUzPhoneDisplay(saved));
    });
  }, []);

  useEffect(() => {
    setError(null);
  }, [i18n.language]);

  useEffect(() => {
    if (step !== "otp" || secondsLeft <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step, secondsLeft]);

  const startCooldown = (seconds: number) => {
    const wait = Math.max(1, seconds);
    setResendAt(Date.now() + wait * 1000);
    setNow(Date.now());
  };

  const fail = (err: unknown, fallback: string) => {
    const retry = readRetryAfter(err);
    if (retry) startCooldown(retry);
    setError(mapAuthError(err, fallback));
  };

  const run = async (task: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await task();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const sendCode = async (nextIntent: PhoneIntent, from: OtpFrom) => {
    if (from === "signup" && displayName.trim().length < 2) {
      setError(t("auth.nameRequired"));
      return;
    }
    if (from === "signup" && !termsAccepted) {
      setError(t("auth.termsRequired"));
      return;
    }
    if (!isCompleteUzPhone(phone)) {
      setError(t("auth.phoneFull"));
      return;
    }
    await run(async () => {
      try {
        const sent = await auth.requestPhoneCode(normalizeUzPhone(phone), nextIntent);
        setIntent(nextIntent);
        setOtpFrom(from);
        setCode("");
        lastAutoCode.current = "";
        startCooldown(sent.resendAfter);
        setStep("otp");
      } catch (err) {
        fail(err, t("auth.codeSendFailed"));
      }
    });
  };

  const verifyCode = async (raw: string) => {
    if (!isCompleteOtp(raw)) {
      setError(t("auth.smsRequired"));
      return;
    }
    await run(async () => {
      try {
        const result = await auth.signInWithPhoneCode(
          normalizeUzPhone(phone),
          raw,
          referralCode.trim() || undefined,
          intent,
        );
        if (!result.isNew) return;
        setStep("name");
        if (otpFrom === "signup" && displayName.trim().length >= 2) {
          await auth.finishNewUserName(displayName.trim());
        }
      } catch (err) {
        fail(err, t("auth.wrongCode"));
      }
    });
  };

  useEffect(() => {
    if (step !== "otp" || !isCompleteOtp(code) || busy) return;
    if (lastAutoCode.current === code) return;
    lastAutoCode.current = code;
    void verifyCode(code);
    // verifyCode identity changes every render; the last-code guard stops repeats.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step]);

  const onBack = useCallback(() => {
    setError(null);
    if (step === "otp") {
      setStep(otpFrom === "signup" ? "signup" : otpFrom === "password" ? "password" : "landing");
      return;
    }
    if (step === "name") {
      setError(t("auth.nameRequired"));
      return;
    }
    if (step === "landing") {
      onExit();
      return;
    }
    if (step === "email-register" || step === "email-forgot" || step === "email-verify") {
      setStep("email");
      return;
    }
    if (step === "notice") {
      setStep("email");
      return;
    }
    setStep("landing");
  }, [onExit, otpFrom, step, t]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const onGoogle = () => {
    setError(null);
    google.clearError();
    void setPendingReferralCode(referralCode);
    void google.promptGoogle();
  };

  const onPasswordLogin = () => {
    if (!isCompleteUzPhone(phone)) {
      setError(t("auth.phoneFull"));
      return;
    }
    if (password.length < 1) {
      setError(t("auth.passwordRequired"));
      return;
    }
    void run(async () => {
      try {
        await auth.signInWithPassword(normalizeUzPhone(phone), password);
      } catch (err) {
        fail(err, t("auth.wrongPassword"));
      }
    });
  };

  const onEmailLogin = () => {
    const address = email.trim();
    if (!address.includes("@")) {
      setError(t("auth.emailInvalid"));
      return;
    }
    if (password.length < 8) {
      setError(t("auth.passwordRequired"));
      return;
    }
    void run(async () => {
      try {
        await auth.signInWithEmail(address, password);
      } catch (err) {
        fail(err, t("auth.emailOrPassword"));
      }
    });
  };

  const onEmailRegister = () => {
    const address = email.trim();
    if (emailName.trim().length < 2) {
      setError(t("auth.nameRequired"));
      return;
    }
    if (!address.includes("@")) {
      setError(t("auth.emailInvalid"));
      return;
    }
    if (password.length < 8) {
      setError(t("auth.passwordShort"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }
    if (!termsAccepted) {
      setError(t("auth.termsRequired"));
      return;
    }
    void run(async () => {
      try {
        await registerWithEmail(address, password, emailName.trim());
        setPassword("");
        setConfirmPassword("");
        setStep("email-verify");
      } catch (err) {
        fail(err, t("auth.emailDeliveryFailed"));
      }
    });
  };

  const onForgot = () => {
    const address = email.trim();
    if (!address.includes("@")) {
      setError(t("auth.emailInvalid"));
      return;
    }
    void run(async () => {
      try {
        await forgotEmailPassword(address);
        setNotice({
          title: t("auth.emailSent"),
          body: t("auth.forgotGeneric"),
        });
        setStep("notice");
      } catch (err) {
        fail(err, t("auth.emailDeliveryFailed"));
      }
    });
  };

  const onSaveName = () => {
    const name = displayName.trim();
    if (name.length < 2) {
      setError(t("auth.nameRequired"));
      return;
    }
    void run(async () => {
      try {
        await auth.finishNewUserName(name);
      } catch (err) {
        fail(err, t("auth.saveError"));
      }
    });
  };

  if (legal === "terms") {
    return <TermsOfUseView onBack={() => setLegal(null)} />;
  }
  if (legal === "privacy") {
    return <PrivacyPolicyView onBack={() => setLegal(null)} />;
  }

  const phoneRow = (
    <AuthPhoneInput
      value={phone}
      onChangeText={(value) => setPhone(formatUzPhoneDisplay(value))}
    />
  );

  let body: ReactNode = null;
  if (step === "landing") {
    body = (
      <View style={[styles.landingShell, { minHeight: landingShellMinHeight }]}>
        <View style={[styles.landingForm, { paddingTop: landingTopInset }]}>
          <View style={styles.landingHeadline}>
            <AuthTitle title={t("auth.discoverTitle")} subtitle={t("auth.discoverSub")} />
          </View>
          {phoneRow}
          <AuthPrimaryButton
            label={t("common.continue")}
            busy={busy}
            onPress={() => void sendCode("login", "landing")}
          />
          <AuthErrorText message={showError} />
          <AuthDivider />
          <AuthSecondaryButton
            label={t("auth.googleContinue")}
            onPress={onGoogle}
            disabled={google.busy || busy}
            icon={<GoogleMark />}
          />
          <AuthSecondaryButton
            label={t("auth.emailLogin")}
            onPress={() => {
              setError(null);
              setStep("email");
            }}
            icon={<Ionicons name="mail-outline" size={22} color={C.fg} />}
          />
          <AuthInlineLink
            label={t("auth.passwordLoginLink")}
            onPress={() => {
              setError(null);
              setStep("password");
            }}
          />
        </View>
        <View style={styles.landingBottom}>
          <AuthInviteField
            open={inviteOpen}
            onToggle={() => setInviteOpen((open) => !open)}
            value={referralCode}
            onChangeText={setReferralCode}
          />
          <AuthFooter onTerms={() => setLegal("terms")} onPrivacy={() => setLegal("privacy")} />
        </View>
      </View>
    );
  } else if (step === "otp") {
    body = (
      <AuthEditorialStage centered>
        <AuthHeading
          title={t("auth.otpTitle")}
          subtitle={t("auth.otpSub", { phone: `+998 ${formatUzPhoneDisplay(phone)}` })}
          align="center"
        />
        <AuthOtpInput
          value={code}
          onChange={(next) => {
            setCode(next);
            if (next.length < OTP_LENGTH) lastAutoCode.current = "";
          }}
          label={t("auth.otpTitle")}
          disabled={busy}
          hasError={Boolean(showError)}
        />
        <AuthErrorText message={showError} />
        <AuthPrimaryButton
          label={t("auth.verify")}
          busy={busy}
          showArrow={false}
          onPress={() => void verifyCode(code)}
        />
        {secondsLeft > 0 ? (
          <Text maxFontSizeMultiplier={1.3} style={[styles.hint, { fontWeight: "400" }]}>
            {t("auth.resendIn", { seconds: secondsLeft })}
          </Text>
        ) : (
          <AuthInlineLink
            label={t("auth.resend")}
            disabled={busy}
            onPress={() => void sendCode(intent, otpFrom)}
          />
        )}
      </AuthEditorialStage>
    );
  } else if (step === "name") {
    body = (
      <>
        <AuthTitle title={t("auth.nameTitle")} subtitle={t("auth.nameHint")} />
        <AuthTextField
          label={t("auth.fullName")}
          placeholder={t("auth.fullName")}
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          autoCorrect
        />
        <AuthPrimaryButton label={t("common.continue")} busy={busy} onPress={onSaveName} />
      </>
    );
  } else if (step === "signup") {
    body = (
      <View style={[styles.signupShell, { minHeight: signupShellMinHeight }]}>
        <View style={[styles.signupForm, { paddingTop: signupTopInset }]}>
          <AuthHeading title={t("auth.signupTitle")} subtitle={t("auth.signupSub")} />
          <AuthLabeledTextField
            label={t("auth.fullName")}
            placeholder={t("auth.fullName")}
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            autoCorrect
          />
          <AuthLabeledPhoneInput
            label={t("auth.phoneTitle")}
            value={phone}
            onChangeText={(value) => setPhone(formatUzPhoneDisplay(value))}
          />
          <AuthInviteField
            open={inviteOpen}
            onToggle={() => setInviteOpen((open) => !open)}
            value={referralCode}
            onChangeText={setReferralCode}
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: termsAccepted }}
            accessibilityLabel={t("auth.signupAgree")}
            onPress={() => setTermsAccepted((value) => !value)}
            style={styles.checkRow}
          >
            <View style={[styles.check, termsAccepted && styles.checkOn]}>
              {termsAccepted ? <Ionicons name="checkmark" size={16} color={C.onAccent} /> : null}
            </View>
            <Text maxFontSizeMultiplier={1.4} style={[styles.checkLabel, { fontWeight: "400" }]}>
              {t("auth.signupAgree")}
            </Text>
          </Pressable>
          <AuthErrorText message={showError} />
          <AuthPrimaryButton
            label={t("common.continue")}
            busy={busy}
            showArrow={false}
            onPress={() => void sendCode("register", "signup")}
          />
        </View>
        <View style={styles.signupFlexSpacer} />
        <View style={styles.signupLegal}>
          <AuthFooter onTerms={() => setLegal("terms")} onPrivacy={() => setLegal("privacy")} />
        </View>
      </View>
    );
  } else if (step === "password") {
    body = (
      <AuthEditorialStage>
        <AuthHeading title={t("auth.passwordTitle")} subtitle={t("auth.passwordScreenSub")} />
        <AuthLabeledPhoneInput
          label={t("auth.phoneTitle")}
          value={phone}
          onChangeText={(value) => setPhone(formatUzPhoneDisplay(value))}
        />
        <AuthLabeledTextField
          label={t("auth.passwordPlaceholder")}
          placeholder={t("auth.passwordPlaceholder")}
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete="password"
          textContentType="password"
        />
        <AuthInlineLink
          label={t("auth.forgotPassword")}
          disabled={busy}
          onPress={() => void sendCode("login", "password")}
        />
        <AuthErrorText message={showError} />
        <AuthPrimaryButton
          label={t("auth.login")}
          busy={busy}
          showArrow={false}
          onPress={onPasswordLogin}
        />
        <AuthInlineLink
          label={t("auth.createAccount")}
          onPress={() => {
            setError(null);
            setStep("signup");
          }}
        />
      </AuthEditorialStage>
    );
  } else if (step === "email" || step === "email-register") {
    const registering = step === "email-register";
    body = (
      <>
        <AuthTitle
          title={registering ? t("auth.emailRegisterTitle") : t("auth.emailLoginTitle")}
          subtitle={registering ? t("auth.emailRegisterSub") : t("auth.emailLoginSub")}
        />
        {registering ? (
          <AuthTextField
            label={t("auth.fullName")}
            placeholder={t("auth.fullName")}
            value={emailName}
            onChangeText={setEmailName}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            autoCorrect
          />
        ) : null}
        <AuthTextField
          label={t("auth.email")}
          placeholder={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          inputMode="email"
        />
        <AuthTextField
          label={t("auth.passwordPlaceholder")}
          placeholder={t("auth.passwordPlaceholder")}
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete={registering ? "password-new" : "password"}
          textContentType={registering ? "newPassword" : "password"}
        />
        {registering ? (
          <AuthTextField
            label={t("auth.confirmPassword")}
            placeholder={t("auth.confirmPassword")}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secure
            autoComplete="password-new"
            textContentType="newPassword"
          />
        ) : null}
        {registering ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: termsAccepted }}
            accessibilityLabel={t("auth.signupAgree")}
            onPress={() => setTermsAccepted((value) => !value)}
            style={styles.checkRow}
          >
            <View style={[styles.check, termsAccepted && styles.checkOn]}>
              {termsAccepted ? <Ionicons name="checkmark" size={16} color={C.onAccent} /> : null}
            </View>
            <Text maxFontSizeMultiplier={1.4} style={[styles.checkLabel, { fontWeight: "400" }]}>
              {t("auth.signupAgree")}
            </Text>
          </Pressable>
        ) : null}
        <AuthPrimaryButton
          label={registering ? t("auth.emailRegister") : t("auth.login")}
          busy={busy}
          onPress={registering ? onEmailRegister : onEmailLogin}
        />
        <AuthInlineLink
          label={registering ? t("auth.login") : t("auth.emailRegister")}
          onPress={() => {
            setError(null);
            setStep(registering ? "email" : "email-register");
          }}
        />
        {registering ? null : (
          <AuthInlineLink
            label={t("auth.emailForgot")}
            onPress={() => {
              setError(null);
              setStep("email-forgot");
            }}
          />
        )}
        {registering ? (
          <AuthFooter onTerms={() => setLegal("terms")} onPrivacy={() => setLegal("privacy")} />
        ) : null}
      </>
    );
  } else if (step === "email-forgot") {
    body = (
      <>
        <AuthTitle title={t("auth.forgotTitle")} subtitle={t("auth.forgotSub")} />
        <AuthTextField
          label={t("auth.email")}
          placeholder={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          inputMode="email"
        />
        <AuthPrimaryButton label={t("common.continue")} busy={busy} onPress={onForgot} />
      </>
    );
  } else if (step === "email-verify") {
    body = (
      <>
        <AuthTitle title={t("auth.emailVerifyTitle")} subtitle={t("auth.emailVerifySub")} />
        <AuthPrimaryButton
          label={t("auth.login")}
          onPress={() => {
            setError(null);
            setStep("email");
          }}
        />
      </>
    );
  } else {
    body = (
      <>
        <AuthTitle title={notice.title} subtitle={notice.body} />
        <AuthPrimaryButton
          label={t("auth.login")}
          onPress={() => {
            setError(null);
            setStep("email");
          }}
        />
      </>
    );
  }

  const editorial = step === "otp" || step === "password" || step === "signup";

  return (
    <>
      <AuthScreenContainer
        landing={step === "landing"}
        editorial={editorial}
        flushLegalBottom={step === "signup"}
        onBack={step === "landing" ? undefined : onBack}
      >
        <Animated.View
          key={step}
          entering={reduced ? undefined : FadeIn.duration(200)}
          style={[styles.stack, editorial && styles.stackEditorial]}
        >
          {body}
          {step === "landing" || editorial ? null : <AuthErrorText message={showError} />}
        </Animated.View>
      </AuthScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  stack: {
    width: "100%",
    gap: 16,
  },
  stackEditorial: {
    flexGrow: 1,
    width: "100%",
  },
  landingShell: {
    width: "100%",
    flexGrow: 1,
    justifyContent: "space-between",
  },
  landingForm: {
    width: "100%",
    gap: 14,
  },
  landingHeadline: {
    width: "100%",
    marginBottom: 8,
  },
  landingBottom: {
    width: "100%",
    flexShrink: 0,
    gap: verticalScale(12),
    paddingTop: verticalScale(14),
  },
  signupShell: {
    width: "100%",
    flexGrow: 1,
    justifyContent: "space-between",
  },
  signupForm: {
    width: "100%",
    gap: 18,
  },
  signupFlexSpacer: {
    width: "100%",
    flexGrow: 1,
    flexShrink: 1,
    minHeight: verticalScale(12),
  },
  signupLegal: {
    width: "100%",
    flexShrink: 0,
    alignItems: "center",
    paddingTop: verticalScale(8),
  },
  hint: {
    textAlign: "center",
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: C.muted,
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
  checkLabel: {
    flex: 1,
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: C.fg,
  },
});
