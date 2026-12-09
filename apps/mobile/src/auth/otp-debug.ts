import { normalizeUzPhone } from "./phone-format";

/** Backend `OTP_DEBUG_DISPLAY_E164` bilan bir xil. */
export const OTP_DEBUG_DISPLAY_E164 = "+998997042616";

export function phoneToE164Uz(input: string): string | null {
  const nine = normalizeUzPhone(input);
  if (nine.length !== 9) return null;
  return `+998${nine}`;
}

/** `.env` dagi `EXPO_PUBLIC_OTP_DEBUG_DISPLAY` — faqat allowlist + backend `debug_code` bilan ishlaydi. */
export function isOtpDebugDisplayClientEnabled(): boolean {
  const raw = process.env.EXPO_PUBLIC_OTP_DEBUG_DISPLAY?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

export function isAllowlistedOtpDebugPhone(input: string): boolean {
  const e164 = phoneToE164Uz(input);
  return e164 === OTP_DEBUG_DISPLAY_E164;
}

function otpDebugClientEnabledForPhone(phone: string): boolean {
  if (!isAllowlistedOtpDebugPhone(phone)) return false;
  if (typeof __DEV__ !== "undefined" && __DEV__) return true;
  return isOtpDebugDisplayClientEnabled();
}

/** UI va avtoto‘ldirish — faqat allowlist test raqami. */
export function pickOtpDebugCodeForUi(phone: string, debugCode?: string): string | undefined {
  if (!otpDebugClientEnabledForPhone(phone)) return undefined;
  const code = debugCode?.trim();
  return code ? code : undefined;
}