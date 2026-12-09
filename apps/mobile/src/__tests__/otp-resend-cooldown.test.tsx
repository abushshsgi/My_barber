jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("../api/auth", () => ({
  fetchPhoneOtpSendStatus: jest.fn().mockRejectedValue(new Error("offline")),
}));

import { readRetryAfter } from "../auth/auth-errors";
import {
  OTP_COOLDOWN_IDLE,
  canRequestOtpResend,
  formatOtpCooldownMmSs,
  isOtpRateLimitReady,
  isOtpRateLimitRunning,
  isOtpResendRunning,
  otpCooldownSecondsLeft,
  startOtpCooldown,
  startOtpCooldownFromEndsAt,
  tickOtpCooldown,
} from "../auth/otp-resend-cooldown";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { useOtpResendCooldown } from "../auth/useOtpResendCooldown";

type CooldownApi = ReturnType<typeof useOtpResendCooldown>;

function CooldownProbe({
  active,
  apiRef,
}: {
  active: boolean;
  apiRef: { current: CooldownApi | null };
}) {
  const api = useOtpResendCooldown({
    flowActive: active,
  });
  apiRef.current = api;
  return null;
}

describe("otp resend cooldown model", () => {
  const t0 = 1_700_000_000_000;

  it("formats MM:SS for the live timer", () => {
    expect(formatOtpCooldownMmSs(0)).toBe("00:00");
    expect(formatOtpCooldownMmSs(9)).toBe("00:09");
    expect(formatOtpCooldownMmSs(65)).toBe("01:05");
    expect(formatOtpCooldownMmSs(3599)).toBe("59:59");
  });

  it("transitions rate-limit countdown to ready at 00:00", () => {
    let model = startOtpCooldown(OTP_COOLDOWN_IDLE, 60, "rateLimit", t0);
    expect(isOtpRateLimitRunning(model)).toBe(true);
    expect(otpCooldownSecondsLeft(model, t0)).toBe(60);
    expect(otpCooldownSecondsLeft(model, t0 + 59_999)).toBe(1);

    model = tickOtpCooldown(model, t0 + 60_000);
    expect(otpCooldownSecondsLeft(model, t0 + 60_000)).toBe(0);
    expect(isOtpRateLimitRunning(model)).toBe(false);
    expect(isOtpRateLimitReady(model)).toBe(true);
  });

  it("starts cooldown from server next_resend_at unix seconds", () => {
    const model = startOtpCooldownFromEndsAt(OTP_COOLDOWN_IDLE, t0 + 45_000, "resend", t0);
    expect(otpCooldownSecondsLeft(model, t0)).toBe(45);
  });

  it("returns to idle after a normal resend cooldown completes", () => {
    let model = startOtpCooldown(OTP_COOLDOWN_IDLE, 30, "resend", t0);
    model = tickOtpCooldown(model, t0 + 30_000);
    expect(model).toEqual(OTP_COOLDOWN_IDLE);
    expect(isOtpResendRunning(model)).toBe(false);
  });

  it("reactivates the resend action when idle or rate-limit ready", () => {
    expect(canRequestOtpResend(OTP_COOLDOWN_IDLE, false)).toBe(true);
    const ready = tickOtpCooldown(
      startOtpCooldown(OTP_COOLDOWN_IDLE, 5, "rateLimit", t0),
      t0 + 5_000,
    );
    expect(canRequestOtpResend(ready, false)).toBe(true);
    expect(canRequestOtpResend(ready, true)).toBe(false);

    const running = startOtpCooldown(OTP_COOLDOWN_IDLE, 10, "rateLimit", t0);
    expect(canRequestOtpResend(running, false)).toBe(false);
  });

  it("restarts countdown when a new 429 retry_after is applied", () => {
    const ready = tickOtpCooldown(
      startOtpCooldown(OTP_COOLDOWN_IDLE, 3, "rateLimit", t0),
      t0 + 3_000,
    );
    const restarted = startOtpCooldown(ready, 120, "rateLimit", t0 + 4_000);
    expect(isOtpRateLimitRunning(restarted)).toBe(true);
    expect(isOtpRateLimitReady(restarted)).toBe(false);
    expect(otpCooldownSecondsLeft(restarted, t0 + 4_000)).toBe(120);
  });

  it("reads retry_after attached by the API client", () => {
    const err = new Error("API 429: wait");
    (err as Error & { retryAfter?: number }).retryAfter = 42.2;
    expect(readRetryAfter(err)).toBe(43);
  });
});

describe("useOtpResendCooldown", () => {
  const apiRef: { current: CooldownApi | null } = { current: null };

  beforeEach(() => {
    apiRef.current = null;
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const mountProbe = (active: boolean) => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(<CooldownProbe active={active} apiRef={apiRef} />);
    });
    return tree;
  };

  it("cleans up interval on unmount and when screen becomes inactive", () => {
    const tree = mountProbe(true);
    const api = apiRef.current;
    expect(api).not.toBeNull();

    act(() => {
      api!.startCooldown(5, "rateLimit");
    });
    expect(apiRef.current!.secondsLeft).toBe(5);

    act(() => {
      tree!.update(<CooldownProbe active={false} apiRef={apiRef} />);
    });
    expect(apiRef.current!.model).toEqual(OTP_COOLDOWN_IDLE);

    act(() => {
      tree!.unmount();
      jest.advanceTimersByTime(10_000);
    });
  });

  it("ticks to rate-limit ready and enables resend without auto-send", () => {
    const tree = mountProbe(true);

    act(() => {
      apiRef.current!.startCooldown(2, "rateLimit");
    });
    expect(canRequestOtpResend(apiRef.current!.model, false)).toBe(false);

    act(() => {
      jest.advanceTimersByTime(2_000);
    });

    expect(isOtpRateLimitReady(apiRef.current!.model)).toBe(true);
    expect(canRequestOtpResend(apiRef.current!.model, false)).toBe(true);
    expect(apiRef.current!.secondsLeft).toBe(0);

    act(() => {
      tree!.unmount();
    });
  });

  it("restarts timer on a follow-up 429 while still on the screen", () => {
    const tree = mountProbe(true);

    act(() => {
      apiRef.current!.startCooldown(1, "rateLimit");
    });
    act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(isOtpRateLimitReady(apiRef.current!.model)).toBe(true);

    act(() => {
      apiRef.current!.startCooldown(90, "rateLimit");
    });
    expect(isOtpRateLimitRunning(apiRef.current!.model)).toBe(true);
    expect(apiRef.current!.secondsLeft).toBe(90);

    act(() => {
      tree!.unmount();
    });
  });
});