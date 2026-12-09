/**
 * Backend `generate_otp_code` 4 raqam (`0000`–`9999`).
 * Ekran shu formatga mos. 6 raqamli maydon serverni rad etadi.
 */
export const OTP_LENGTH = 4;

export function otpDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, OTP_LENGTH);
}

export function isCompleteOtp(value: string): boolean {
  return otpDigits(value).length === OTP_LENGTH;
}
