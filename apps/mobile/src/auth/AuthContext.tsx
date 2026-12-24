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
import {
  loginWithEmail as apiEmail,
  loginWithGoogle as apiGoogle,
  loginWithPassword as apiPassword,
  sendEmailOtp,
  sendPhoneCode,
  verifyEmailOtp,
  verifyPhoneCode,
  type AuthSuccess,
} from "../api/auth";
import { fetchMe, updateMe, type ApiUser } from "../api/user";
import { needsOnboarding } from "../lib/onboarding";
import { prefetchCareCatalog } from "../lib/care-catalog-cache";
import { isOnline } from "../lib/network-status";
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  saveSession,
  setLastPhone,
  type StoredUser,
} from "./storage";
import { normalizeOtpLength } from "./otp";
import { pickOtpDebugCodeForUi } from "./otp-debug";

function warmCareWeather(
  lat: number | string | null | undefined,
  lon: number | string | null | undefined,
) {
  void import("../hooks/useCareWeather").then(({ prefetchCareWeather }) => {
    void prefetchCareWeather({
      savedLat: lat != null ? Number(lat) : null,
      savedLon: lon != null ? Number(lon) : null,
    });
  });
}

type AuthContextValue = {
  user: ApiUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  needsOnboarding: boolean;
  signInWithGoogle: (idToken: string, referralCode?: string, nonce?: string) => Promise<void>;
  signInWithPhoneCode: (
    phone: string,
    code: string,
    referralCode?: string,
    intent?: "login" | "register",
  ) => Promise<{ isNew: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithEmailOtp: (
    email: string,
    code: string,
    referralCode?: string,
  ) => Promise<{ isNew: boolean }>;
  finishNewUserName: (name: string) => Promise<void>;
  signInWithPassword: (phone: string, password: string) => Promise<void>;
  requestPhoneCode: (
    phone: string,
    intent?: "login" | "register",
  ) => Promise<{
    detail: string;
    resendAfter: number;
    nextResendAt?: number;
    delivery?: string;
    codeLength: number;
    /** Faqat dev + allowlist raqam; log/analyticsga yuborilmaydi. */
    debugOtp?: string;
  }>;
  requestEmailOtp: (email: string) => Promise<{
    detail: string;
    resendAfter: number;
    codeLength: number;
  }>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function storedToApiUser(stored: StoredUser): ApiUser {
  return {
    id: stored.id,
    email: stored.email || "",
    phone: stored.phone,
    full_name: stored.name,
    first_name: stored.first_name || stored.name,
    last_name: stored.last_name,
    birth_year: stored.birth_year,
    latitude: stored.latitude,
    longitude: stored.longitude,
    onboarding_completed: stored.onboarding_completed,
    require_profile_location: stored.require_profile_location,
  };
}

function apiUserToStored(user: ApiUser): StoredUser {
  return {
    id: user.id,
    phone: user.phone,
    name: user.full_name || [user.first_name, user.last_name].filter(Boolean).join(" "),
    email: user.email,
    first_name: user.first_name,
    last_name: user.last_name,
    birth_year: user.birth_year ?? null,
    latitude: user.latitude ?? null,
    longitude: user.longitude ?? null,
    onboarding_completed: user.onboarding_completed,
    require_profile_location: user.require_profile_location,
  };
}

function normalizeAuthUser(user: ApiUser, isNewUser?: boolean): ApiUser {
  if (isNewUser) {
    return { ...user, onboarding_completed: false };
  }
  return user;
}

/** Faqat server sessiyani rad etganda — internet uzilishi logout qilmaydi. */
function isUnauthorizedError(err: unknown): boolean {
  if (!isOnline()) return false;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b401\b|token|credentials|authenticated|авториз/i.test(msg);
}

async function persistAuth(data: AuthSuccess) {
  const user = normalizeAuthUser(data.user, data.is_new_user);
  await saveSession({
    access: data.access,
    refresh: data.refresh,
    session_id: data.session_id,
    user: apiUserToStored(user),
  });
  if (user.phone) {
    const digits = user.phone.replace(/\D/g, "").slice(-9);
    if (digits) await setLastPhone(digits);
  }
  return user;
}

async function persistUserCache(user: ApiUser) {
  const access = await getAccessToken();
  const refresh = await getRefreshToken();
  if (!access || !refresh) return;
  await saveSession({
    access,
    refresh,
    user: apiUserToStored(user),
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const signedInRef = useRef(false);
  const bootGenRef = useRef(0);

  const refreshMe = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      if (!signedInRef.current) setUser(null);
      return;
    }
    try {
      const me = await fetchMe();
      setUser(me);
      await persistUserCache(me);
    } catch (err) {
      if (isUnauthorizedError(err)) {
        signedInRef.current = false;
        await clearSession();
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    const gen = ++bootGenRef.current;
    let cancelled = false;
    const watchdog = setTimeout(() => {
      if (!cancelled && gen === bootGenRef.current) setLoading(false);
    }, 5000);
    (async () => {
      try {
        const token = await getAccessToken();
        const cached = await getStoredUser();

        if (!token) {
          // OAuth redirect: Google login boot bilan parallel — yangi sessiyani o'chirmaymiz.
          if (!cancelled && !signedInRef.current && gen === bootGenRef.current) {
            setUser(null);
          }
          return;
        }

        if (cached && !cancelled && !signedInRef.current) {
          setUser(storedToApiUser(cached));
          warmCareWeather(cached.latitude, cached.longitude);
          void prefetchCareCatalog({ recommended: true });
        }

        try {
          const me = await fetchMe();
          if (!cancelled && gen === bootGenRef.current && !signedInRef.current) {
            setUser(me);
            await persistUserCache(me);
            warmCareWeather(me.latitude, me.longitude);
            void prefetchCareCatalog({ recommended: true });
          } else if (!cancelled && signedInRef.current) {
            // Login allaqachon bo'lgan — faqat cache yangilash
            await persistUserCache(me);
          }
        } catch (err) {
          if (isUnauthorizedError(err) && !signedInRef.current) {
            await clearSession();
            if (!cancelled) setUser(null);
          }
        }
      } catch {
        if (!cancelled && !signedInRef.current) setUser(null);
      } finally {
        clearTimeout(watchdog);
        if (!cancelled && gen === bootGenRef.current) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(watchdog);
    };
  }, []);

  const applyAuthSuccess = useCallback(async (data: AuthSuccess) => {
    signedInRef.current = true;
    bootGenRef.current += 1;
    const user = await persistAuth(data);
    setUser(user);
    setLoading(false);
    // Parvarish home: geo + ob-havo + katalog oldindan — demo kutish bo‘lmasin
    warmCareWeather(user.latitude, user.longitude);
    void prefetchCareCatalog({ recommended: true });
    try {
      const me = await fetchMe();
      const merged = data.is_new_user ? { ...me, onboarding_completed: false } : me;
      setUser(merged);
      await persistUserCache(merged);
      warmCareWeather(merged.latitude, merged.longitude);
      void prefetchCareCatalog({ recommended: true });
    } catch {
      /* login user bilan davom */
    }
  }, []);

  const signInWithGoogle = useCallback(
    async (idToken: string, referralCode?: string, nonce?: string) => {
      const data = await apiGoogle(idToken, referralCode, nonce);
      await applyAuthSuccess(data);
      const { trackAuthSuccess } = await import("../lib/analytics");
      trackAuthSuccess({ isNewUser: Boolean(data.is_new_user), method: "google" });
    },
    [applyAuthSuccess],
  );

  const stashAuth = useCallback(async (data: AuthSuccess) => {
    signedInRef.current = true;
    bootGenRef.current += 1;
    await persistAuth(data);
  }, []);

  const signInWithPhoneCode = useCallback(
    async (
      phone: string,
      code: string,
      referralCode?: string,
      intent: "login" | "register" = "login",
    ) => {
      const data = await verifyPhoneCode(phone, code, intent, referralCode);
      const { trackAuthSuccess } = await import("../lib/analytics");
      trackAuthSuccess({ isNewUser: Boolean(data.is_new_user), method: "phone" });
      if (data.is_new_user) {
        await stashAuth(data);
        return { isNew: true };
      }
      await applyAuthSuccess(data);
      return { isNew: false };
    },
    [applyAuthSuccess, stashAuth],
  );

  const finishNewUserName = useCallback(async (name: string) => {
    const me = await updateMe({ full_name: name.trim() });
    const merged = { ...me, onboarding_completed: false as const };
    setUser(merged);
    setLoading(false);
    await persistUserCache(merged);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const data = await apiEmail(email, password);
      await applyAuthSuccess(data);
      const { trackAuthSuccess } = await import("../lib/analytics");
      trackAuthSuccess({ isNewUser: Boolean(data.is_new_user), method: "password" });
    },
    [applyAuthSuccess],
  );

  const requestEmailOtp = useCallback(async (email: string) => {
    const res = await sendEmailOtp(email.trim().toLowerCase());
    return {
      detail: res.detail,
      codeLength: normalizeOtpLength(res.code_length ?? 6),
      resendAfter: typeof res.resend_after === "number" ? res.resend_after : 60,
    };
  }, []);

  const signInWithEmailOtp = useCallback(
    async (email: string, code: string, referralCode?: string) => {
      const data = await verifyEmailOtp(email.trim().toLowerCase(), code, referralCode);
      const { trackAuthSuccess } = await import("../lib/analytics");
      trackAuthSuccess({ isNewUser: Boolean(data.is_new_user), method: "email_otp" });
      if (data.is_new_user) {
        await stashAuth(data);
        return { isNew: true };
      }
      await applyAuthSuccess(data);
      return { isNew: false };
    },
    [applyAuthSuccess, stashAuth],
  );

  const signInWithPassword = useCallback(
    async (phone: string, password: string) => {
      const data = await apiPassword(phone, password);
      await applyAuthSuccess(data);
      const { trackAuthSuccess } = await import("../lib/analytics");
      trackAuthSuccess({ isNewUser: Boolean(data.is_new_user), method: "password" });
    },
    [applyAuthSuccess],
  );

  const requestPhoneCode = useCallback(async (
    phone: string,
    intent: "login" | "register" = "login",
  ) => {
    await setLastPhone(phone);
    const res = await sendPhoneCode(phone, intent);
    const debugOtp = pickOtpDebugCodeForUi(phone, res.debug_code);
    return {
      detail: res.detail,
      delivery: res.delivery,
      codeLength: normalizeOtpLength(res.code_length),
      resendAfter: typeof res.resend_after === "number" ? res.resend_after : 60,
      nextResendAt: typeof res.next_resend_at === "number" ? res.next_resend_at : undefined,
      debugOtp,
    };
  }, []);

  const signOut = useCallback(async () => {
    signedInRef.current = false;
    try {
      const { unregisterUserPushTokens } = await import("../lib/register-user-push");
      await unregisterUserPushTokens();
    } catch {
      /* offline */
    }
    await clearSession();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      needsOnboarding: needsOnboarding(user),
      signInWithGoogle,
      signInWithPhoneCode,
      signInWithPassword,
      signInWithEmail,
      signInWithEmailOtp,
      finishNewUserName,
      requestPhoneCode,
      requestEmailOtp,
      signOut,
      refreshMe,
    }),
    [
      user,
      loading,
      signInWithGoogle,
      signInWithPhoneCode,
      signInWithPassword,
      signInWithEmail,
      signInWithEmailOtp,
      finishNewUserName,
      requestPhoneCode,
      requestEmailOtp,
      signOut,
      refreshMe,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth AuthProvider ichida ishlatilsin");
  return ctx;
}
