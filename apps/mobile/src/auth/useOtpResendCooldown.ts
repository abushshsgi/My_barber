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
  /** Auth flow ochiq (komponent mount) — rate-limit taymeri butun login oqimida. */
  flowActive: boolean;
  /** OTP ekranida oddiy resend `resend_after` taymeri. */
  resendTimerActive: boolean;
};

function clearResendOnly(model: OtpCooldownModel): OtpCooldownModel {
  if (model.phase === "running" && model.kind === "resend") {
    return OTP_COOLDOWN_IDLE;
  }
  if (model.phase === "rateLimitReady" || model.kind === "rateLimit") {
    return model;
  }
  return model;
}

export function useOtpResendCooldown({
  flowActive,
  resendTimerActive,
}: UseOtpResendCooldownOptions) {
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
    if (!flowActive) {
      clearTimer();
      setModel(OTP_COOLDOWN_IDLE);
    }
  }, [flowActive, clearTimer]);

  useEffect(() => {
    if (!resendTimerActive) {
      setModel((prev) => clearResendOnly(prev));
    }
  }, [resendTimerActive]);

  const timerShouldRun =
    flowActive &&
    model.phase === "running" &&
    (model.kind === "rateLimit" || resendTimerActive);

  useEffect(() => {
    if (!timerShouldRun) {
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
  }, [timerShouldRun, model.endsAtMs, clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const secondsLeft = otpCooldownSecondsLeft(model, nowMs);

  return {
    model,
    secondsLeft,
    startCooldown,
    resetCooldown,
  };
}