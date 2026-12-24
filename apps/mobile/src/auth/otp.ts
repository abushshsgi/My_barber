/**
 * Telefon OTP uzunligi providerga bog'liq (backend 4–8, odatda 4), email OTP esa 6.
 * Aniq uzunlik `send` javobidagi `code_length` dan olinadi.
 */
export const DEFAULT_OTP_LENGTH = 4;
export const OTP_LENGTH = DEFAULT_OTP_LENGTH;
const MIN_OTP_LENGTH = 4;
const MAX_OTP_LENGTH = 8;

export function normalizeOtpLength(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < MIN_OTP_LENGTH || n > MAX_OTP_LENGTH) return DEFAULT_OTP_LENGTH;
  return n;
}

export function otpDigits(value: string, length: number = OTP_LENGTH): string {
  return value.replace(/\D/g, "").slice(0, length);
}

export function isCompleteOtp(value: string, length: number = OTP_LENGTH): boolean {
  return otpDigits(value, length).length === length;
}
