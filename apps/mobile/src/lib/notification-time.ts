import type { TFunction } from "i18next";

export function formatNotificationTimeAgo(iso: string, t: TFunction): string {
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return t("notifications.time.justNow");
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t("notifications.time.minutes", { count: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return t("notifications.time.hours", { count: diffHr });
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return t("notifications.time.days", { count: diffDay });
  return t("notifications.time.weeks", { count: Math.floor(diffDay / 7) });
}