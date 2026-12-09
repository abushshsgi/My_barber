import { useCallback, useEffect, useRef, useState } from "react";
import {
  OTP_COOLDOWN_IDLE,
  type OtpCooldownKind,
  type OtpCooldownModel,
  otpCooldownSecondsLeft,
  startOtpCooldown,
  startOtpCooldownFromEndsAt,
  tickOtpCooldown,
} from "./otp-resend-cooldown";
import {
  clearOtpResendEndsAt,
  loadOtpResendEndsAt,
  storeOtpResendEndsAt,
} from "./otp-cooldown-storage";

type UseOtpResendCooldownOptions = {
  /** Auth flow ochiq (komponent mount) — taymer butun login oqimida. */
  flowActive: boolean;
  /** Telefon E.164 — qayta ochilganda backend/storage bilan sinxronlash uchun. */
  phoneE164?: string | null;
};

async function persistEndsAt(phoneE164: string | null | undefined, endsAtMs: number) {
  if (!phoneE164 || endsAtMs <= Date.now()) {
    if (phoneE164) await clearOtpResendEndsAt(phoneE164);
    return;
  }
  await storeOtpResendEndsAt(phoneE164, endsAtMs);
}

export function useOtpResendCooldown({ flowActive, phoneE164 }: UseOtpResendCooldownOptions) {
  const [model, setModel] = useState<OtpCooldownModel>(OTP_COOLDOWN_IDLE);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const phoneRef = useRef<string | null | undefined>(phoneE164);

  useEffect(() => {
    phoneRef.current = phoneE164;
  }, [phoneE164]);

  const clearTimer = useCallback(() => {
    if (intervalRef.current != null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const applyRunning = useCallback(
    (next: OtpCooldownModel, kind: OtpCooldownKind) => {
      const at = Date.now();
      setNowMs(at);
      setModel(next);
      if (next.phase === "running" && next.kind === kind) {
        void persistEndsAt(phoneRef.current, next.endsAtMs);
      }
    },
    [],
  );

  const startCooldown = useCallback(
    (seconds: number, kind: OtpCooldownKind) => {
      const at = Date.now();
      const next = startOtpCooldown(OTP_COOLDOWN_IDLE, seconds, kind, at);
      applyRunning(next, kind);
    },
    [applyRunning],
  );

  const startCooldownFromEndsAt = useCallback(
    (endsAtMs: number, kind: OtpCooldownKind) => {
      const at = Date.now();
      const next = startOtpCooldownFromEndsAt(OTP_COOLDOWN_IDLE, endsAtMs, kind, at);
      applyRunning(next, kind);
    },
    [applyRunning],
  );

  const syncFromStorage = useCallback(async (phone: string) => {
    const endsAtMs = await loadOtpResendEndsAt(phone);
    if (endsAtMs) {
      startCooldownFromEndsAt(endsAtMs, "resend");
      return true;
    }
    return false;
  }, [startCooldownFromEndsAt]);

  const resetCooldown = useCallback(() => {
    clearTimer();
    setModel(OTP_COOLDOWN_IDLE);
    void clearOtpResendEndsAt(phoneRef.current ?? "");
  }, [clearTimer]);

  useEffect(() => {
    if (!flowActive) {
      clearTimer();
      setModel(OTP_COOLDOWN_IDLE);
    }
  }, [flowActive, clearTimer]);

  const timerShouldRun = flowActive && model.phase === "running";

  useEffect(() => {
    if (!timerShouldRun) {
      clearTimer();
      return;
    }

    const tick = () => {
      const at = Date.now();
      setNowMs(at);
      setModel((prev) => {
        const next = tickOtpCooldown(prev, at);
        if (next.phase !== "running" && prev.phase === "running") {
          void clearOtpResendEndsAt(phoneRef.current ?? "");
        }
        return next;
      });
    };

    tick();
    clearTimer();
    intervalRef.current = setInterval(tick, 1000);

    return clearTimer;
  }, [timerShouldRun, model.endsAtMs, clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  useEffect(() => {
    if (!flowActive || !phoneE164) return;
    void (async () => {
      if (await syncFromStorage(phoneE164)) return;
      try {
        const { fetchPhoneOtpSendStatus } = await import("../api/auth");
        const status = await fetchPhoneOtpSendStatus(phoneE164);
        if (status.retry_after > 0) {
          if (typeof status.next_resend_at === "number" && status.next_resend_at > 0) {
            startCooldownFromEndsAt(status.next_resend_at * 1000, "resend");
          } else {
            startCooldown(status.retry_after, "resend");
          }
        }
      } catch {
        /* offline yoki API xatosi */
      }
    })();
  }, [flowActive, phoneE164, syncFromStorage, startCooldown, startCooldownFromEndsAt]);

  const secondsLeft = otpCooldownSecondsLeft(model, nowMs);

  return {
    model,
    secondsLeft,
    startCooldown,
    startCooldownFromEndsAt,
    syncFromStorage,
    resetCooldown,
  };
}