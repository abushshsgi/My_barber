import { HelpCircle, KeyRound, Mail, Send, type LucideIcon } from "lucide-react";
import type { AuthMethod, RegistrationMethod } from "@/lib/admin-api";
import { GoogleGlyph } from "./GoogleGlyph";

type IconComponent = LucideIcon | typeof GoogleGlyph;

export const REGISTRATION_META: Record<
  RegistrationMethod,
  { label: string; short: string; icon: IconComponent; color: string }
> = {
  google: { label: "Google", short: "Google", icon: GoogleGlyph, color: "#111111" },
  telegram: { label: "Telegram", short: "Telegram", icon: Send, color: "#6b7280" },
  email: { label: "Email / Password", short: "Email", icon: Mail, color: "#a3a3a3" },
  unknown: { label: "Unknown / Legacy", short: "Legacy", icon: HelpCircle, color: "#d4d4d4" },
};

export const AUTH_METHOD_META: Record<AuthMethod, { label: string; icon: IconComponent }> = {
  google: { label: "Google", icon: GoogleGlyph },
  telegram: { label: "Telegram", icon: Send },
  password: { label: "Parol", icon: KeyRound },
  email_otp: { label: "Email OTP", icon: Mail },
};
