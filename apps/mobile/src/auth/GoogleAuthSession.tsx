import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getGoogleWebClientId } from "../api/auth";
import i18n from "../i18n/config";
import { mapAuthError } from "./auth-errors";
import { useAuth } from "./AuthContext";

type GoogleAuthContextValue = {
  ready: boolean;
  busy: boolean;
  error: string | null;
  clearError: () => void;
  promptGoogle: () => Promise<void>;
};

const GoogleAuthContext = createContext<GoogleAuthContextValue | null>(null);

/** Web OAuth redirect — native da kerak emas. */
export function shouldSkipSplashForOAuth(): boolean {
  return false;
}

async function completeBackendSignIn(
  auth: ReturnType<typeof useAuth>,
  idToken: string,
  nonce?: string,
): Promise<void> {
  const { consumePendingReferralCode } = await import("../lib/referral-storage");
  const referral = await consumePendingReferralCode();
  await auth.signInWithGoogle(idToken, referral, nonce);
}

async function createGoogleNonce(): Promise<{ raw: string; digest: string }> {
  const Crypto = await import("expo-crypto");
  const raw = Crypto.randomUUID().replace(/-/g, "") + Crypto.randomUUID().replace(/-/g, "");
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  return { raw, digest };
}

/**
 * Faqat native Google Sign-In (Play Services / iOS account sheet).
 * Brauzer, WebView, AuthSession — yo'q.
 */
export function GoogleAuthSessionProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const googleClientId = getGoogleWebClientId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nativeReady, setNativeReady] = useState(false);
  const configuredRef = useRef(false);

  useEffect(() => {
    if (!googleClientId || configuredRef.current) return;
    let cancelled = false;
    void (async () => {
      try {
        const { GoogleSignin } = await import("@react-native-google-signin/google-signin");
        GoogleSignin.configure({
          webClientId: googleClientId,
          offlineAccess: false,
          forceCodeForRefreshToken: false,
        });
        configuredRef.current = true;
        if (!cancelled) setNativeReady(true);
      } catch (err) {
        if (__DEV__) console.warn("[google-auth] native configure failed", err);
        if (!cancelled) {
          setNativeReady(false);
          setError(i18n.t("auth.googleNotReady"));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [googleClientId]);

  useEffect(() => {
    if (!auth.isAuthenticated) setBusy(false);
  }, [auth.isAuthenticated]);

  const promptGoogle = useCallback(async () => {
    setError(null);
    if (!googleClientId) {
      setError(i18n.t("auth.googleMissingClient"));
      return;
    }
    if (!nativeReady) {
      setError(i18n.t("auth.googleNotReady"));
      return;
    }

    setBusy(true);
    try {
      const {
        GoogleSignin,
        isSuccessResponse,
        isErrorWithCode,
        statusCodes,
      } = await import("@react-native-google-signin/google-signin");

      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Original Sign-In: nonce is iOS/paid Universal-dependent. We still send raw
      // nonce when the ID token includes a claim; Android often omits nonce.
      const { raw: nonceRaw, digest: nonceDigest } = await createGoogleNonce();
      let response;
      try {
        response = await GoogleSignin.signIn({ nonce: nonceDigest } as { nonce: string });
      } catch {
        response = await GoogleSignin.signIn();
      }

      if (!isSuccessResponse(response)) {
        setBusy(false);
        return;
      }

      let idToken = response.data.idToken;
      if (!idToken) {
        const tokens = await GoogleSignin.getTokens();
        idToken = tokens.idToken;
      }
      if (!idToken) {
        setBusy(false);
        setError(i18n.t("auth.googleNoToken"));
        return;
      }
      await completeBackendSignIn(auth, idToken, nonceRaw);
    } catch (err: unknown) {
      try {
        const { isErrorWithCode, statusCodes } = await import(
          "@react-native-google-signin/google-signin"
        );
        if (isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED) {
          setError(null);
        } else if (isErrorWithCode(err) && err.code === statusCodes.IN_PROGRESS) {
          setError(null);
        } else if (
          isErrorWithCode(err) &&
          err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE
        ) {
          setError(i18n.t("auth.googlePlayServices"));
        } else {
          const msg = err instanceof Error ? err.message : i18n.t("auth.googleError");
          setError(
            /DEVELOPER_ERROR|10:|ApiException:\s*10|Code:\s*10/i.test(msg)
              ? i18n.t("auth.googleDeveloperError")
              : mapAuthError(msg, i18n.t("auth.googleError")),
          );
        }
      } catch {
        const msg = err instanceof Error ? err.message : i18n.t("auth.googleError");
        setError(mapAuthError(msg, i18n.t("auth.googleError")));
      }
    } finally {
      setBusy(false);
    }
  }, [auth, googleClientId, nativeReady]);

  const value = useMemo(
    () => ({
      ready: Boolean(googleClientId && nativeReady),
      busy,
      error,
      clearError: () => setError(null),
      promptGoogle,
    }),
    [googleClientId, nativeReady, busy, error, promptGoogle],
  );

  return <GoogleAuthContext.Provider value={value}>{children}</GoogleAuthContext.Provider>;
}

export function useGoogleAuth() {
  const ctx = useContext(GoogleAuthContext);
  if (!ctx) throw new Error("useGoogleAuth GoogleAuthSessionProvider ichida");
  return ctx;
}
