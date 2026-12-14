import { Platform } from "react-native";
import {
  formatUzPhoneDisplay,
  normalizeUzPhone,
} from "../auth/phone-format";
import { apiJson } from "./client";
import { getExtraGoogleClientId, apiUrl } from "./config";
import type { ApiUser } from "./user";

export { formatUzPhoneDisplay, normalizeUzPhone };

export type AuthSuccess = {
  access: string;
  refresh: string;
  is_new_user?: boolean;
  session_id?: number;
  user: ApiUser;
};

export type PhoneSendCodeResponse = {
  detail: string;
  phone: string;
  delivery?: string;
  /** Backend OTP uzunligi (4 mahalliy, 6 OTP.dev). Kelmasa mijoz 4 deb oladi. */
  code_length?: number;
  resend_after?: number;
  next_resend_at?: number;
  /** Faqat server ruxsat berganda. UI va loglarda ko‘rsatilmaydi. */
  debug_code?: string;
};

export type PhoneOtpSendStatusResponse = {
  phone: string;
  can_resend: boolean;
  retry_after: number;
  next_resend_at?: number | null;
};

function clientMeta() {
  return {
    client_kind: Platform.OS === "web" ? "web" : "expo",
    app_version: "1.0.0",
    device_name: `MySaloon App (${Platform.OS})`,
  };
}

export type AuthMethodsResponse = {
  methods: {
    telegram: boolean;
    email_otp: boolean;
    google: boolean;
    sms: boolean;
    phone_otp: boolean;
  };
  sms_disabled: boolean;
  default: "telegram" | "email_otp" | "google" | null;
};

export async function fetchAuthMethods(): Promise<AuthMethodsResponse> {
  return apiJson<AuthMethodsResponse>("/api/v1/auth/methods/", {
    method: "GET",
  });
}

export async function loginWithGoogle(
  idToken: string,
  referralCode?: string,
  nonce?: string,
): Promise<AuthSuccess> {
  return apiJson<AuthSuccess>("/api/v1/auth/google/", {
    method: "POST",
    body: JSON.stringify({
      id_token: idToken,
      ...(nonce?.trim() ? { nonce: nonce.trim() } : {}),
      ...(referralCode?.trim() ? { referral_code: referralCode.trim().toUpperCase() } : {}),
      ...clientMeta(),
    }),
  });
}

export async function checkPhone(phone: string): Promise<{
  phone: string;
  next: "password" | "otp";
}> {
  // Network/5xx ni yutib yubormaymiz — LoginScreen catch da ko‘rsatiladi.
  // Aks holda offline bo‘lsa ham “yangi user” kabi kod yuborishga o‘tib ketardi.
  return apiJson("/api/v1/auth/phone/check/", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export async function sendPhoneCode(
  phone: string,
  intent: "login" | "register" = "login",
): Promise<PhoneSendCodeResponse> {
  return apiJson("/api/v1/auth/phone/send-code/", {
    method: "POST",
    body: JSON.stringify({ phone, intent }),
  });
}

export async function fetchPhoneOtpSendStatus(
  phone: string,
): Promise<PhoneOtpSendStatusResponse> {
  return apiJson("/api/v1/auth/phone/send-status/", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export async function verifyPhoneCode(
  phone: string,
  code: string,
  intent: "login" | "register" = "login",
  referralCode?: string,
): Promise<AuthSuccess> {
  return apiJson("/api/v1/auth/phone/verify/", {
    method: "POST",
    body: JSON.stringify({
      phone,
      code,
      intent,
      ...(referralCode?.trim() ? { referral_code: referralCode.trim().toUpperCase() } : {}),
      ...clientMeta(),
    }),
  });
}

export async function loginWithPassword(
  phone: string,
  password: string,
): Promise<AuthSuccess> {
  return apiJson("/api/v1/auth/phone/password-login/", {
    method: "POST",
    body: JSON.stringify({ phone, password, ...clientMeta() }),
  });
}

export async function registerWithEmail(
  email: string,
  password: string,
  fullName: string,
): Promise<{ detail: string }> {
  return apiJson("/api/v1/auth/email/register/", {
    method: "POST",
    body: JSON.stringify({ email, password, full_name: fullName }),
  });
}

export async function loginWithEmail(email: string, password: string): Promise<AuthSuccess> {
  return apiJson("/api/v1/auth/email/login/", {
    method: "POST",
    body: JSON.stringify({ email, password, ...clientMeta() }),
  });
}

export type EmailOtpSendResponse = {
  detail: string;
  email: string;
  delivery?: string;
  code_length?: number;
  resend_after?: number;
  next_resend_at?: number | null;
};

export async function sendEmailOtp(email: string): Promise<EmailOtpSendResponse> {
  return apiJson("/api/v1/auth/email/otp/send/", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function verifyEmailOtp(
  email: string,
  code: string,
  referralCode?: string,
): Promise<AuthSuccess> {
  return apiJson("/api/v1/auth/email/otp/verify/", {
    method: "POST",
    body: JSON.stringify({
      email,
      code,
      ...(referralCode?.trim() ? { referral_code: referralCode.trim().toUpperCase() } : {}),
      ...clientMeta(),
    }),
  });
}

export async function reverifyAccount(payload: {
  password?: string;
  code?: string;
}): Promise<{ detail: string }> {
  return apiJson("/api/v1/auth/account/reverify/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function changeAccountPhone(
  phone: string,
  code: string,
): Promise<{ detail: string; user: ApiUser }> {
  return apiJson("/api/v1/auth/phone/change/", {
    method: "POST",
    body: JSON.stringify({ phone, code }),
  });
}

export async function forgotEmailPassword(email: string): Promise<{ detail: string }> {
  return apiJson("/api/v1/auth/email/forgot/", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resetEmailPassword(
  token: string,
  password: string,
): Promise<{ detail: string }> {
  return apiJson("/api/v1/auth/email/reset/", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export async function verifyEmailLink(token: string): Promise<{ detail: string }> {
  return apiJson("/api/v1/auth/email/verify-link/", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export async function setPassword(password: string): Promise<{ detail: string; user: ApiUser }> {
  return apiJson("/api/v1/auth/phone/set-password/", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export async function changePassword(
  oldPassword: string,
  newPassword: string,
): Promise<{ detail: string; user: ApiUser }> {
  return apiJson("/api/v1/auth/phone/change-password/", {
    method: "POST",
    body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
  });
}

/** Refresh — circular importdan qochish uchun raw fetch. */
export async function refreshAccessToken(refresh: string): Promise<{
  access: string;
  refresh?: string;
}> {
  const res = await fetch(apiUrl("/api/v1/auth/token/refresh/"), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) throw new Error(`Refresh failed: ${res.status}`);
  return (await res.json()) as { access: string; refresh?: string };
}

export function getGoogleClientId(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
  return fromEnv || getExtraGoogleClientId();
}

/**
 * Web OAuth client ID (client_type 3) — native Google Sign-In da idToken uchun kerak.
 * Android client ID Cloud Console da package+SHA-1 bilan qoladi (google-services.json).
 */
export function getGoogleWebClientId(): string {
  return getGoogleClientId();
}

