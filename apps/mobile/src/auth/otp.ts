/** Mahalliy provayderlar 4 xonali; OTP.dev odatda 6. */
export const DEFAULT_OTP_LENGTH = 4;

export type OtpLength = 4 | 6;

export function normalizeOtpLength(raw?: number | null): OtpLength {
  return raw === 6 ? 6 : DEFAULT_OTP_LENGTH;
}

export function otpDigits(value: string, length: number = DEFAULT_OTP_LENGTH): string {
  const cap = normalizeOtpLength(length);
  return value.replace(/\D/g, "").slice(0, cap);
}

export function isCompleteOtp(value: string, length: number = DEFAULT_OTP_LENGTH): boolean {
  const cap = normalizeOtpLength(length);
  const digits = value.replace(/\D/g, "");
  return digits.length === cap;
}

/** @deprecated `normalizeOtpLength` va parametrli `isCompleteOtp` ishlating. */
export const OTP_LENGTH = DEFAULT_OTP_LENGTH;