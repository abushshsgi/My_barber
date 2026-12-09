/** OTP qayta yuborish / 429 kutish — testlab bo‘ladigan holat mashinasi. */

export type OtpCooldownKind = "resend" | "rateLimit";

export type OtpCooldownPhase = "idle" | "running" | "rateLimitReady";

export type OtpCooldownModel = {
  phase: OtpCooldownPhase;
  kind: OtpCooldownKind | null;
  endsAtMs: number;
};

export const OTP_COOLDOWN_IDLE: OtpCooldownModel = {
  phase: "idle",
  kind: null,
  endsAtMs: 0,
};

export function startOtpCooldown(
  _prev: OtpCooldownModel,
  seconds: number,
  kind: OtpCooldownKind,
  nowMs: number,
): OtpCooldownModel {
  const wait = Math.max(1, Math.ceil(seconds));
  return {
    phase: "running",
    kind,
    endsAtMs: nowMs + wait * 1000,
  };
}

export function startOtpCooldownFromEndsAt(
  _prev: OtpCooldownModel,
  endsAtMs: number,
  kind: OtpCooldownKind,
  nowMs: number,
): OtpCooldownModel {
  if (!Number.isFinite(endsAtMs) || endsAtMs <= nowMs) {
    return OTP_COOLDOWN_IDLE;
  }
  return {
    phase: "running",
    kind,
    endsAtMs,
  };
}

export function tickOtpCooldown(model: OtpCooldownModel, nowMs: number): OtpCooldownModel {
  if (model.phase !== "running" || model.endsAtMs <= 0) return model;
  if (nowMs < model.endsAtMs) return model;
  if (model.kind === "rateLimit") {
    return { phase: "rateLimitReady", kind: null, endsAtMs: 0 };
  }
  return OTP_COOLDOWN_IDLE;
}

export function otpCooldownSecondsLeft(model: OtpCooldownModel, nowMs: number): number {
  if (model.phase !== "running") return 0;
  return Math.max(0, Math.ceil((model.endsAtMs - nowMs) / 1000));
}

export function formatOtpCooldownMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export function canRequestOtpResend(model: OtpCooldownModel, busy: boolean): boolean {
  if (busy) return false;
  return model.phase !== "running";
}

export function isOtpRateLimitRunning(model: OtpCooldownModel): boolean {
  return model.phase === "running" && model.kind === "rateLimit";
}

export function isOtpRateLimitReady(model: OtpCooldownModel): boolean {
  return model.phase === "rateLimitReady";
}

export function isOtpResendRunning(model: OtpCooldownModel): boolean {
  return model.phase === "running" && model.kind === "resend";
}