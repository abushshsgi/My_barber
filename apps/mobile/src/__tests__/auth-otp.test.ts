import {
  DEFAULT_OTP_LENGTH,
  isCompleteOtp,
  normalizeOtpLength,
  otpDigits,
} from "../auth/otp";

describe("normalizeOtpLength", () => {
  it("defaults to 4 when missing or unknown", () => {
    expect(normalizeOtpLength()).toBe(4);
    expect(normalizeOtpLength(undefined)).toBe(4);
    expect(normalizeOtpLength(null)).toBe(4);
    expect(normalizeOtpLength(5)).toBe(4);
    expect(normalizeOtpLength(8)).toBe(4);
  });

  it("accepts 6 from backend", () => {
    expect(normalizeOtpLength(6)).toBe(6);
  });
});

describe("otpDigits", () => {
  it("caps at 4 for legacy providers", () => {
    expect(otpDigits("12ab345678", 4)).toBe("1234");
    expect(otpDigits("123456", 4)).toBe("1234");
  });

  it("caps at 6 for OTP.dev", () => {
    expect(otpDigits("12ab345678", 6)).toBe("123456");
    expect(otpDigits("12345", 6)).toBe("12345");
  });
});

describe("isCompleteOtp", () => {
  it("validates 4-digit codes", () => {
    expect(isCompleteOtp("1234", 4)).toBe(true);
    expect(isCompleteOtp("123", 4)).toBe(false);
    expect(isCompleteOtp("12345", 4)).toBe(false);
  });

  it("validates 6-digit codes", () => {
    expect(isCompleteOtp("123456", 6)).toBe(true);
    expect(isCompleteOtp("12345", 6)).toBe(false);
    expect(isCompleteOtp("1234567", 6)).toBe(false);
  });

  it("uses default length 4 for backward compatibility", () => {
    expect(DEFAULT_OTP_LENGTH).toBe(4);
    expect(isCompleteOtp("1234")).toBe(true);
    expect(isCompleteOtp("123456")).toBe(false);
  });
});

describe("resend code_length update scenario", () => {
  it("switches validation when length changes from 4 to 6", () => {
    let length = normalizeOtpLength(4);
    expect(isCompleteOtp("1234", length)).toBe(true);
    expect(isCompleteOtp("123456", length)).toBe(false);

    length = normalizeOtpLength(6);
    expect(isCompleteOtp("1234", length)).toBe(false);
    expect(isCompleteOtp("123456", length)).toBe(true);
  });
});