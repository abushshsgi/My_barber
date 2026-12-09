import {
  OTP_DEBUG_DISPLAY_E164,
  isAllowlistedOtpDebugPhone,
  phoneToE164Uz,
  pickOtpDebugCodeForUi,
} from "../auth/otp-debug";

describe("otp debug allowlist", () => {
  const prevEnv = process.env.EXPO_PUBLIC_OTP_DEBUG_DISPLAY;

  afterEach(() => {
    if (prevEnv === undefined) {
      delete process.env.EXPO_PUBLIC_OTP_DEBUG_DISPLAY;
    } else {
      process.env.EXPO_PUBLIC_OTP_DEBUG_DISPLAY = prevEnv;
    }
  });

  it("normalizes Uzbek numbers to E.164 for comparison", () => {
    expect(phoneToE164Uz("997042616")).toBe(OTP_DEBUG_DISPLAY_E164);
    expect(phoneToE164Uz("+998 99 704 26 16")).toBe(OTP_DEBUG_DISPLAY_E164);
    expect(isAllowlistedOtpDebugPhone("901112233")).toBe(false);
  });

  it("shows debug OTP only for allowlisted number when EXPO flag is on", () => {
    process.env.EXPO_PUBLIC_OTP_DEBUG_DISPLAY = "true";

    expect(pickOtpDebugCodeForUi("997042616", "8642")).toBe("8642");
    expect(pickOtpDebugCodeForUi("901112233", "8642")).toBeUndefined();
  });

  it("never shows debug OTP when EXPO flag is off", () => {
    delete process.env.EXPO_PUBLIC_OTP_DEBUG_DISPLAY;

    expect(pickOtpDebugCodeForUi("997042616", "8642")).toBeUndefined();
  });
});