import { AUTH_CANVAS } from "../theme/auth-canvas";
import { authErrorKey } from "../auth/auth-errors";
import { DEFAULT_OTP_LENGTH, isCompleteOtp, otpDigits } from "../auth/otp";
import {
  formatUzPhoneDisplay,
  isCompleteUzPhone,
  normalizeUzPhone,
} from "../auth/phone-format";

describe("auth canvas", () => {
  it("keeps the login on a pure white minimal canvas", () => {
    expect(AUTH_CANVAS.bg).toBe("#FFFFFF");
    expect(AUTH_CANVAS.field).toBe("#F5F5F5");
    expect(AUTH_CANVAS.fg).toBe("#111111");
    expect(AUTH_CANVAS.muted).toBe("#6B7280");
    expect(AUTH_CANVAS.border).toBe("#E5E7EB");
  });
});

describe("uz phone format", () => {
  it("keeps nine local digits", () => {
    expect(normalizeUzPhone("+998 90 123 45 67")).toBe("901234567");
    expect(normalizeUzPhone("90 123 45 67")).toBe("901234567");
    expect(isCompleteUzPhone("901234567")).toBe(true);
    expect(isCompleteUzPhone("90123")).toBe(false);
  });

  it("formats the display mask", () => {
    expect(formatUzPhoneDisplay("901234567")).toBe("90 123 45 67");
  });
});

describe("otp entry", () => {
  it("matches the default 4-digit backend code", () => {
    expect(DEFAULT_OTP_LENGTH).toBe(4);
    expect(otpDigits("12ab3456", 4)).toBe("1234");
    expect(isCompleteOtp("1234", 4)).toBe(true);
    expect(isCompleteOtp("123", 4)).toBe(false);
  });
});

describe("auth error keys", () => {
  it("maps known server phrases without keeping the API prefix", () => {
    expect(authErrorKey("API 400: Noto'g'ri kod.")).toBe("auth.wrongCode");
    expect(authErrorKey("Avval emailni tasdiqlang.")).toBe("auth.emailNotVerified");
    expect(authErrorKey("random")).toBeNull();
  });
});
