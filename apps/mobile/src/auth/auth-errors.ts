import i18n from "../i18n/config";
import { parseThrottleWaitFromDetail } from "./throttle-retry";

/** Serverdagi barqaror o‘zbek matnlar — tanlangan til kalitiga. */
const AUTH_ERROR_KEYS: Record<string, string> = {
  "Telefon raqami noto'g'ri.": "auth.phoneInvalid",
  "4 raqamli kodni kiriting.": "auth.smsRequired",
  "Noto'g'ri kod.": "auth.wrongCode",
  "Kod muddati tugagan yoki yuborilmagan. Yangi kod so'rang.": "auth.codeExpired",
  "Juda ko'p noto'g'ri urinish. Yangi kod so'rang.": "auth.tooManyCodes",
  "Yangi kod uchun biroz kuting.": "auth.resendWait",
  "Bugun juda ko'p kod so'raldi. Ertaga yoki parol bilan kiring.": "auth.dailyLimit",
  "Tasdiq kodi yuborilmadi. SMS xizmati hozircha sozlanmagan.": "auth.smsUnavailable",
  "Tasdiq kodi yuborilmadi. SMS xizmati hozircha ishlamayapti.": "auth.smsUnavailable",
  "Telefon yoki parol noto'g'ri.": "auth.wrongPassword",
  "Juda ko'p noto'g'ri urinish. Biroz kuting.": "auth.tooManyPasswords",
  "Email yoki parol noto'g'ri.": "auth.emailOrPassword",
  "Avval emailni tasdiqlang.": "auth.emailNotVerified",
  "Bu email allaqachon band.": "auth.emailTaken",
  "Email noto'g'ri.": "auth.emailInvalid",
  "Tiklash havolasi yaroqsiz yoki muddati tugagan.": "auth.resetInvalid",
  "Tiklash havolasi allaqachon ishlatilgan.": "auth.resetUsed",
  "Havola muddati tugagan yoki noto'g'ri.": "auth.verifyInvalid",
  "Havola allaqachon ishlatilgan.": "auth.verifyUsed",
  "Tasdiqlash xati yuborilmadi. Email xizmati hozircha ishlamayapti.": "auth.emailDeliveryFailed",
  "Bu raqamdan allaqachon akkaunt ochilgan. Kirish uchun davom eting.": "auth.phoneTaken",
  "Bu raqam sartarosh akkauntiga biriktirilgan. Sartarosh ilovasidan kiring.": "auth.phoneBarber",
  "Akkaunt faol emas.": "auth.accountInactive",
};

export function authErrorKey(message: string): string | null {
  const cleaned = message.replace(/^API\s+\d+:\s*/i, "").replace(/\s+/g, " ").trim();
  return AUTH_ERROR_KEYS[cleaned] ?? null;
}

export function mapAuthError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  if (!raw.trim()) return fallback;
  const key = authErrorKey(raw);
  if (key && i18n.exists(key)) return String(i18n.t(key));
  const cleaned = raw.replace(/^API\s+\d+:\s*/i, "").trim();
  return cleaned || fallback;
}

export function readRetryAfter(err: unknown): number | null {
  const retry = (err as { retryAfter?: number } | null)?.retryAfter;
  if (typeof retry === "number" && Number.isFinite(retry) && retry > 0) {
    return Math.ceil(retry);
  }
  if (err instanceof Error) {
    return parseThrottleWaitFromDetail(err.message);
  }
  if (typeof err === "string") {
    return parseThrottleWaitFromDetail(err);
  }
  return null;
}

export function isThrottleRateLimitError(err: unknown): boolean {
  const raw =
    err instanceof Error ? err.message : typeof err === "string" ? err : "";
  if (readRetryAfter(err)) return true;
  return /throttled|expected available in/i.test(raw);
}
