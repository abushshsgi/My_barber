import { useCallback, useEffect, useRef, useState } from "react";
import {
  OTP_COOLDOWN_IDLE,
  type OtpCooldownKind,
  type OtpCooldownModel,
  otpCooldownSecondsLeft,
  startOtpCooldown,
  tickOtpCooldown,
} from "./otp-resend-cooldown";

type UseOtpResendCooldownOptions = {
  /** false bo‘lsa interval to‘xtaydi va holat idle ga qaytadi (ekrandan chiqish). */
  active: boolean;
};

export function useOtpResendCooldown({ active }: UseOtpResendCooldownOptions) {
  const [model, setModel] = useState<OtpCooldownModel>(OTP_COOLDOWN_IDLE);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (intervalRef.current != null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startCooldown = useCallback((seconds: number, kind: OtpCooldownKind) => {
    const at = Date.now();
    setNowMs(at);
    setModel((prev) => startOtpCooldown(prev, seconds, kind, at));
  }, []);

  const resetCooldown = useCallback(() => {
    clearTimer();
    setModel(OTP_COOLDOWN_IDLE);
  }, [clearTimer]);

  useEffect(() => {
    if (!active) {
      clearTimer();
      setModel(OTP_COOLDOWN_IDLE);
    }
  }, [active, clearTimer]);

  useEffect(() => {
    if (!active || model.phase !== "running") {
      clearTimer();
      return;
    }

    const tick = () => {
      const at = Date.now();
      setNowMs(at);
      setModel((prev) => tickOtpCooldown(prev, at));
    };

    tick();
    clearTimer();
    intervalRef.current = setInterval(tick, 1000);

    return clearTimer;
  }, [active, model.phase, model.endsAtMs, clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const secondsLeft = otpCooldownSecondsLeft(model, nowMs);

  return {
    model,
    secondsLeft,
    startCooldown,
    resetCooldown,
  };
}