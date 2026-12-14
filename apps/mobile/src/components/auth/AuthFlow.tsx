import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import {
  fetchAuthMethods,
  forgotEmailPassword,
  formatUzPhoneDisplay,
  registerWithEmail,
  type AuthMethodsResponse,
} from "../../api/auth";
import { mapAuthError, readRetryAfter } from "../../auth/auth-errors";
import { DEFAULT_OTP_LENGTH, isCompleteOtp, normalizeOtpLength } from "../../auth/otp";
import { isCompleteUzPhone, normalizeUzPhone } from "../../auth/phone-format";
import { useAuth } from "../../auth/AuthContext";
import { useGoogleAuth } from "../../auth/GoogleAuthSession";
import { getLastPhone } from "../../auth/storage";
import { PrivacyPolicyView } from "../legal/PrivacyPolicyView";
import { TermsOfUseView } from "../legal/TermsOfUseView";
import { Ionicons } from "@expo/vector-icons";
import { setPendingReferralCode } from "../../lib/referral-storage";
import { AUTH_CANVAS as C } from "../../theme/auth-canvas";
import { fontSize, verticalScale } from "../../utils/responsive";
import {
  AuthDivider,
  AuthEditorialStage,
  AuthErrorText,
  AuthFooter,
  AuthFormShell,
  AuthHeading,
  AuthInlineLink,
  AuthInviteField,
  AuthLabeledPhoneInput,
  AuthLabeledTextField,
  AuthPhoneInput,
  AuthPrimaryButton,
  AuthScreenContainer,
  AuthSecondaryButton,
  AuthTermsCheckbox,
  AuthTitle,
  GoogleMark,
  useAuthEditorialShellMinHeight,
  useAuthEditorialTopInset,
  useAuthLandingShellMinHeight,
  useAuthLandingTopInset,
} from "./AuthControls";
import { AuthOtpInput } from "./OtpCodeField";
import { OtpDevCodeHint } from "./OtpDevCodeHint";
import { OtpResendHint } from "./OtpResendHint";
import {
  canRequestOtpResend,
  isOtpRateLimitRunning,
  isOtpResendRunning,
} from "../../auth/otp-resend-cooldown";
import { useOtpResendCooldown } from "../../auth/useOtpResendCooldown";

type Step =
  | "landing"
  | "telegram-phone"
  | "otp"
  | "name"
  | "signup"
  | "password"
  | "email"
  | "email-otp"
  | "email-otp-verify"
  | "email-register"
  | "email-verify"
  | "email-forgot"
  | "notice";

type OtpFrom = "landing" | "telegram-phone" | "signup" | "password";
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
  const [otpLength, setOtpLength] = useState(DEFAULT_OTP_LENGTH);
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
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [authMethods, setAuthMethods] = useState<AuthMethodsResponse["methods"] | null>(null);
  const lock = useRef(false);
  const phoneE164 = isCompleteUzPhone(phone) ? normalizeUzPhone(phone) : null;
  const otpCooldown = useOtpResendCooldown({
    flowActive: true,
    phoneE164,
  });
  const lastAutoCode = useRef("");

  const rateLimitRunning = isOtpRateLimitRunning(otpCooldown.model);
  const resendRunning = isOtpResendRunning(otpCooldown.model);
  const canResendOtp = canRequestOtpResend(otpCooldown.model, busy);
  const otpCooldownRunning = resendRunning || rateLimitRunning;
  const phoneCodeBlocked = otpCooldownRunning;

  const showError =
    (rateLimitRunning ? null : error) ||
    (step === "landing" || step === "telegram-phone" ? google.error : null);

  useEffect(() => {
    void getLastPhone().then((saved) => {
      if (saved) setPhone(formatUzPhoneDisplay(saved));
    });
  }, []);

  useEffect(() => {
    if (step !== "landing") return;
    let cancelled = false;
    void fetchAuthMethods()
      .then((res) => {
        if (!cancelled) setAuthMethods(res.methods);
      })
      .catch(() => {
        // Offline: keep prior snapshot if any; otherwise show nothing until retry.
        // Server still enforces flags — avoid advertising disabled providers.
        if (!cancelled && !authMethods) {
          setAuthMethods({
            telegram: false,
            email_otp: false,
            google: false,
            sms: false,
            phone_otp: false,
          });
        }
      });
    return () => {
      cancelled = true;
    };
    // Re-fetch whenever user returns to landing (stale capability fix).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    setError(null);
  }, [i18n.language]);

  const fail = (err: unknown, fallback: string) => {
    const retry = readRetryAfter(err);
    if (retry) {
      otpCooldown.startCooldown(retry, "rateLimit");
      setError(null);
      return;
    }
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
        setOtpLength(normalizeOtpLength(sent.codeLength));
        setCode("");
        lastAutoCode.current = "";
        if (sent.nextResendAt) {
          otpCooldown.startCooldownFromEndsAt(sent.nextResendAt * 1000, "resend");
        } else {
          otpCooldown.startCooldown(sent.resendAfter, "resend");
        }
        setDevOtpHint(sent.debugOtp ?? null);
        if (sent.debugOtp) {
          setCode(sent.debugOtp);
        }
        setStep("otp");
      } catch (err) {
        fail(err, t("auth.codeSendFailed"));
      }
    });
  };

  const verifyCode = async (raw: string) => {
    if (!isCompleteOtp(raw, otpLength)) {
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
    if (step !== "otp" || !isCompleteOtp(code, otpLength) || busy) return;
    if (lastAutoCode.current === code) return;
    lastAutoCode.current = code;
    void verifyCode(code);
    // verifyCode identity changes every render; the last-code guard stops repeats.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step, otpLength]);

  const onBack = useCallback(() => {
    setError(null);
    if (step === "otp") {
      setStep(
        otpFrom === "signup"
          ? "signup"
          : otpFrom === "password"
            ? "password"
            : otpFrom === "telegram-phone"
              ? "telegram-phone"
              : "landing",
      );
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
    if (step === "email-otp-verify") {
      setStep("email-otp");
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

  const sendEmailLoginOtp = () => {
    const address = email.trim();
    if (!address.includes("@")) {
      setError(t("auth.emailInvalid"));
      return;
    }
    void run(async () => {
      try {
        setError(null);
        const res = await auth.requestEmailOtp(address);
        setOtpLength(normalizeOtpLength(res.codeLength));
        setCode("");
        lastAutoCode.current = "";
        otpCooldown.startCooldown(
          typeof res.resendAfter === "number" ? res.resendAfter : 60,
          "resend",
        );
        setStep("email-otp-verify");
      } catch (err) {
        const retryAfter = readRetryAfter(err);
        if (typeof retryAfter === "number" && retryAfter > 0) {
          otpCooldown.startCooldown(retryAfter, "rateLimit");
        }
        fail(err, t("auth.codeFailed"));
      }
    });
  };

  const verifyEmailLoginOtp = (rawCode?: string) => {
    const raw = (rawCode ?? code).replace(/\D/g, "");
    if (!isCompleteOtp(raw, otpLength)) {
      setError(t("auth.wrongCode"));
      return;
    }
    void run(async () => {
      try {
        const result = await auth.signInWithEmailOtp(
          email.trim(),
          raw,
          referralCode.trim() || undefined,
        );
        if (!result.isNew) return;
        setStep("name");
      } catch (err) {
        fail(err, t("auth.wrongCode"));
      }
    });
  };

  useEffect(() => {
    if (step !== "email-otp-verify" || !isCompleteOtp(code, otpLength) || busy) return;
    if (lastAutoCode.current === code) return;
    lastAutoCode.current = code;
    verifyEmailLoginOtp(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step, otpLength]);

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

  const landingPhoneNote =
    otpCooldownRunning ? (
      <OtpResendHint secondsLeft={otpCooldown.secondsLeft} />
    ) : showError ? (
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        maxFontSizeMultiplier={1.35}
        style={styles.phoneFieldError}
      >
        {showError}
      </Text>
    ) : null;

  let body: ReactNode = null;
  if (step === "landing") {
    body = (
      <AuthFormShell
        minHeight={landingShellMinHeight}
        topInset={landingTopInset}
        footer={
          <>
            <AuthInviteField
              open={inviteOpen}
              onToggle={() => setInviteOpen((open) => !open)}
              value={referralCode}
              onChangeText={setReferralCode}
            />
            <AuthFooter onTerms={() => setLegal("terms")} onPrivacy={() => setLegal("privacy")} />
          </>
        }
      >
        <View style={styles.landingHeadline}>
          <AuthTitle title={t("auth.welcomeTitle")} subtitle={t("auth.welcomeSub")} />
        </View>
        {authMethods &&
        !authMethods.telegram &&
        !authMethods.email_otp &&
        !authMethods.google ? (
          <AuthErrorText message={t("auth.methodsUnavailable")} />
        ) : null}
        {authMethods?.telegram ? (
          <AuthSecondaryButton
            label={t("auth.telegramContinue")}
            onPress={() => {
              setError(null);
              setStep("telegram-phone");
            }}
            icon={<Ionicons name="paper-plane-outline" size={22} color={C.fg} />}
          />
        ) : null}
        {authMethods?.email_otp ? (
          <AuthSecondaryButton
            label={t("auth.emailOtpContinue")}
            onPress={() => {
              setError(null);
              setStep("email-otp");
            }}
            icon={<Ionicons name="mail-outline" size={22} color={C.fg} />}
          />
        ) : null}
        {authMethods?.google ? (
          <AuthSecondaryButton
            label={t("auth.googleContinue")}
            onPress={onGoogle}
            disabled={google.busy || busy}
            icon={<GoogleMark />}
          />
        ) : null}
        <AuthDivider />
        <AuthInlineLink
          label={t("auth.passwordLoginLink")}
          onPress={() => {
            setError(null);
            setStep("password");
          }}
        />
      </AuthFormShell>
    );
  } else if (step === "telegram-phone") {
    body = (
      <AuthEditorialStage>
        <AuthHeading title={t("auth.telegramPhoneTitle")} subtitle={t("auth.telegramPhoneSub")} />
        <View style={styles.phoneFieldBlock}>
          {phoneRow}
          {landingPhoneNote}
        </View>
        <AuthPrimaryButton
          label={t("common.continue")}
          busy={busy}
          disabled={phoneCodeBlocked}
          onPress={() => void sendCode("login", "telegram-phone")}
        />
      </AuthEditorialStage>
    );
  } else if (step === "email-otp") {
    body = (
      <AuthEditorialStage>
        <AuthHeading title={t("auth.emailOtpTitle")} subtitle={t("auth.emailOtpSub")} />
        <AuthLabeledTextField
          label={t("auth.email")}
          placeholder={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          inputMode="email"
          autoCapitalize="none"
        />
        <AuthPrimaryButton
          label={t("common.continue")}
          busy={busy}
          onPress={sendEmailLoginOtp}
        />
        <AuthInlineLink
          label={t("auth.emailPasswordInstead")}
          onPress={() => {
            setError(null);
            setStep("email");
          }}
        />
      </AuthEditorialStage>
    );
  } else if (step === "email-otp-verify") {
    body = (
      <AuthEditorialStage centered>
        <AuthHeading
          title={t("auth.otpTitle")}
          subtitle={t("auth.emailOtpVerifySub", { email: email.trim() })}
          align="center"
        />
        <AuthOtpInput
          value={code}
          length={otpLength}
          onChange={(next) => {
            setCode(next);
            if (next.length < otpLength) lastAutoCode.current = "";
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
          onPress={() => verifyEmailLoginOtp()}
        />
        <OtpResendHint secondsLeft={otpCooldown.secondsLeft} />
        {canResendOtp ? (
          <AuthInlineLink
            label={t("auth.resend")}
            disabled={busy}
            onPress={sendEmailLoginOtp}
          />
        ) : null}
      </AuthEditorialStage>
    );
  } else if (step === "otp") {
    body = (
      <AuthEditorialStage centered>
        <AuthHeading
          title={t("auth.otpTitle")}
          subtitle={t("auth.telegramOtpSub", {
            phone: `+998 ${formatUzPhoneDisplay(phone)}`,
          })}
          align="center"
        />
        <AuthOtpInput
          value={code}
          length={otpLength}
          onChange={(next) => {
            setCode(next);
            if (next.length < otpLength) lastAutoCode.current = "";
          }}
          label={t("auth.otpTitle")}
          disabled={busy}
          hasError={Boolean(showError)}
        />
        {devOtpHint ? <OtpDevCodeHint code={devOtpHint} /> : null}
        <AuthErrorText message={showError} />
        <AuthPrimaryButton
          label={t("auth.verify")}
          busy={busy}
          showArrow={false}
          onPress={() => void verifyCode(code)}
        />
        {otpCooldownRunning ? (
          <OtpResendHint secondsLeft={otpCooldown.secondsLeft} />
        ) : (
          <OtpResendHint secondsLeft={0} />
        )}
        {canResendOtp ? (
          <AuthInlineLink
            label={t("auth.resend")}
            disabled={busy}
            onPress={() => void sendCode(intent, otpFrom)}
          />
        ) : null}
      </AuthEditorialStage>
    );
  } else if (step === "name") {
    body = (
      <AuthEditorialStage>
        <AuthHeading title={t("auth.nameTitle")} subtitle={t("auth.nameHint")} />
        <AuthLabeledTextField
          label={t("auth.fullName")}
          placeholder={t("auth.fullName")}
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          autoCorrect
          autoFocus
        />
        <AuthErrorText message={showError} />
        <AuthPrimaryButton label={t("common.continue")} busy={busy} onPress={onSaveName} />
      </AuthEditorialStage>
    );
  } else if (step === "signup") {
    const signupLegal = (
      <AuthFooter onTerms={() => setLegal("terms")} onPrivacy={() => setLegal("privacy")} />
    );
    body = (
      <AuthFormShell
        minHeight={signupShellMinHeight}
        topInset={signupTopInset}
        footer={signupLegal}
      >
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
        <AuthTermsCheckbox
          checked={termsAccepted}
          onToggle={() => setTermsAccepted((value) => !value)}
        />
        <AuthErrorText message={showError} />
        <AuthPrimaryButton
          label={t("common.continue")}
          busy={busy}
          disabled={phoneCodeBlocked}
          showArrow={false}
          onPress={() => void sendCode("register", "signup")}
        />
      </AuthFormShell>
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
    const emailForm = (
      <>
        <AuthHeading
          title={registering ? t("auth.emailRegisterTitle") : t("auth.emailLoginTitle")}
          subtitle={registering ? t("auth.emailRegisterSub") : t("auth.emailLoginSub")}
        />
        {registering ? (
          <AuthLabeledTextField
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
        <AuthLabeledTextField
          label={t("auth.email")}
          placeholder={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          inputMode="email"
        />
        <AuthLabeledTextField
          label={t("auth.passwordPlaceholder")}
          placeholder={t("auth.passwordPlaceholder")}
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete={registering ? "password-new" : "password"}
          textContentType={registering ? "newPassword" : "password"}
        />
        {registering ? (
          <AuthLabeledTextField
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
          <AuthTermsCheckbox
            checked={termsAccepted}
            onToggle={() => setTermsAccepted((value) => !value)}
          />
        ) : null}
        <AuthErrorText message={showError} />
        <AuthPrimaryButton
          label={registering ? t("auth.emailRegister") : t("auth.login")}
          busy={busy}
          showArrow={false}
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
      </>
    );
    if (registering) {
      body = (
        <AuthFormShell
          minHeight={signupShellMinHeight}
          topInset={signupTopInset}
          footer={
            <AuthFooter onTerms={() => setLegal("terms")} onPrivacy={() => setLegal("privacy")} />
          }
        >
          {emailForm}
        </AuthFormShell>
      );
    } else {
      body = <AuthEditorialStage>{emailForm}</AuthEditorialStage>;
    }
  } else if (step === "email-forgot") {
    body = (
      <AuthEditorialStage>
        <AuthHeading title={t("auth.forgotTitle")} subtitle={t("auth.forgotSub")} />
        <AuthLabeledTextField
          label={t("auth.email")}
          placeholder={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          inputMode="email"
        />
        <AuthErrorText message={showError} />
        <AuthPrimaryButton
          label={t("common.continue")}
          busy={busy}
          showArrow={false}
          onPress={onForgot}
        />
      </AuthEditorialStage>
    );
  } else if (step === "email-verify") {
    body = (
      <AuthEditorialStage>
        <AuthHeading
          title={t("auth.emailVerifyTitle")}
          subtitle={t("auth.emailVerifySub")}
          align="center"
        />
        <AuthPrimaryButton
          label={t("auth.login")}
          showArrow={false}
          onPress={() => {
            setError(null);
            setStep("email");
          }}
        />
      </AuthEditorialStage>
    );
  } else {
    body = (
      <AuthEditorialStage>
        <AuthHeading title={notice.title} subtitle={notice.body} align="center" />
        <AuthPrimaryButton
          label={t("auth.login")}
          showArrow={false}
          onPress={() => {
            setError(null);
            setStep("email");
          }}
        />
      </AuthEditorialStage>
    );
  }

  const editorial = step !== "landing";

  return (
    <>
      <AuthScreenContainer
        landing={step === "landing"}
        editorial={editorial}
        flushLegalBottom={step === "landing" || step === "signup" || step === "email-register"}
        onBack={step === "landing" ? undefined : onBack}
      >
        <Animated.View
          key={step}
          entering={reduced ? undefined : FadeIn.duration(200)}
          style={[styles.stack, editorial && styles.stackEditorial]}
        >
          {body}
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
  landingHeadline: {
    width: "100%",
    marginBottom: 4,
  },
  phoneFieldBlock: {
    width: "100%",
    gap: 6,
  },
  phoneFieldError: {
    alignSelf: "stretch",
    textAlign: "left",
    fontSize: fontSize(13),
    lineHeight: fontSize(18),
    fontWeight: "400",
    color: C.destructive,
  },
  hint: {
    textAlign: "center",
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: C.muted,
  },
});
