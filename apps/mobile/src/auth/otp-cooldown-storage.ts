import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY_PREFIX = "mysaloon.auth.otpResendEndsAt:";

export async function storeOtpResendEndsAt(phoneE164: string, endsAtMs: number): Promise<void> {
  if (!phoneE164 || endsAtMs <= Date.now()) {
    await clearOtpResendEndsAt(phoneE164);
    return;
  }
  try {
    await AsyncStorage.setItem(`${KEY_PREFIX}${phoneE164}`, String(endsAtMs));
  } catch {
    /* noop */
  }
}

export async function loadOtpResendEndsAt(phoneE164: string): Promise<number | null> {
  if (!phoneE164) return null;
  try {
    const raw = await AsyncStorage.getItem(`${KEY_PREFIX}${phoneE164}`);
    if (!raw) return null;
    const endsAtMs = Number(raw);
    if (!Number.isFinite(endsAtMs) || endsAtMs <= Date.now()) {
      await clearOtpResendEndsAt(phoneE164);
      return null;
    }
    return endsAtMs;
  } catch {
    return null;
  }
}

export async function clearOtpResendEndsAt(phoneE164: string): Promise<void> {
  if (!phoneE164) return;
  try {
    await AsyncStorage.removeItem(`${KEY_PREFIX}${phoneE164}`);
  } catch {
    /* noop */
  }
}