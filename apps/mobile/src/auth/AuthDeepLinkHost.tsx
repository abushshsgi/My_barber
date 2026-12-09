import { useEffect, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { resetEmailPassword, verifyEmailLink } from "../api/auth";
import { mapAuthError } from "./auth-errors";
import {
  AuthErrorText,
  AuthInlineLink,
  AuthPrimaryButton,
  AuthScreenContainer,
  AuthTextField,
  AuthTitle,
} from "../components/auth/AuthControls";

type Pending =
  | { kind: "verify"; token: string }
  | { kind: "reset"; token: string }
  | null;

function readToken(url: string): Pending {
  try {
    const parsed = new URL(url);
    const host = `${parsed.hostname}${parsed.pathname}`.replace(/^\/+/, "");
    const path = parsed.protocol === "mysaloon:" ? parsed.hostname || parsed.pathname : parsed.pathname;
    const token =
      parsed.searchParams.get("token") ||
      parsed.searchParams.get("reset") ||
      "";
    const marker = `${path} ${host}`.toLowerCase();
    if (!token) return null;
    if (marker.includes("reset")) return { kind: "reset", token };
    if (marker.includes("verify-email") || marker.includes("verify")) return { kind: "verify", token };
  } catch {
    return null;
  }
  return null;
}

/** mysaloon:// havolalari. Email tasdiq va parol serverda tekshiriladi. */
export function AuthDeepLinkHost() {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Pending>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const apply = (url: string | null) => {
      if (!url) return;
      const next = readToken(url);
      if (!next) return;
      setMessage(null);
      setError(null);
      setDone(false);
      setPassword("");
      setConfirm("");
      setPending(next);
    };
    void Linking.getInitialURL().then(apply);
    const sub = Linking.addEventListener("url", (event) => apply(event.url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (pending?.kind !== "verify") return;
    let cancelled = false;
    setBusy(true);
    void verifyEmailLink(pending.token)
      .then(() => {
        if (cancelled) return;
        setDone(true);
        setMessage(t("auth.verifySuccess"));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(mapAuthError(err, t("auth.verifyInvalid")));
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pending, t]);

  if (!pending) return null;

  const close = () => {
    setPending(null);
    setDone(false);
    setError(null);
    setMessage(null);
  };

  const submitReset = () => {
    if (pending.kind !== "reset") return;
    if (password.length < 8) {
      setError(t("auth.passwordShort"));
      return;
    }
    if (password !== confirm) {
      setError(t("auth.passwordMismatch"));
      return;
    }
    setBusy(true);
    setError(null);
    void resetEmailPassword(pending.token, password)
      .then(() => {
        setDone(true);
        setMessage(t("auth.resetSuccess"));
        setPassword("");
        setConfirm("");
      })
      .catch((err: unknown) => setError(mapAuthError(err, t("auth.resetInvalid"))))
      .finally(() => setBusy(false));
  };

  const title =
    pending.kind === "verify"
      ? t("auth.verifyTitle")
      : done
        ? t("auth.resetSuccess")
        : t("auth.newPasswordTitle");

  return (
    <View style={styles.fill}>
      <AuthScreenContainer onBack={close}>
        <AuthTitle
          title={pending.kind === "verify" && done ? t("auth.verifySuccess") : title}
          subtitle={
            pending.kind === "reset" && !done
              ? t("auth.newPasswordSub")
              : message || undefined
          }
        />
        {pending.kind === "reset" && !done ? (
          <>
            <AuthTextField
              label={t("auth.newPasswordTitle")}
              placeholder={t("auth.passwordPlaceholder")}
              value={password}
              onChangeText={setPassword}
              secure
              autoComplete="password-new"
              textContentType="newPassword"
            />
            <AuthTextField
              label={t("auth.confirmPassword")}
              placeholder={t("auth.confirmPassword")}
              value={confirm}
              onChangeText={setConfirm}
              secure
              autoComplete="password-new"
              textContentType="newPassword"
            />
            <AuthPrimaryButton
              label={t("auth.updatePassword")}
              busy={busy}
              onPress={submitReset}
            />
          </>
        ) : (
          <AuthPrimaryButton label={t("auth.close")} busy={pending.kind === "verify" && busy} onPress={close} />
        )}
        <AuthErrorText message={error} />
        {pending.kind === "reset" && !done ? (
          <AuthInlineLink label={t("auth.close")} onPress={close} />
        ) : null}
      </AuthScreenContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 40,
  },
});
