import type { AppIconName } from "./app-icons";

export function notificationCategoryIcon(
  type: string | undefined,
  payload: Record<string, unknown> | undefined,
): AppIconName {
  const category = String(payload?.category || type || "").toLowerCase();
  if (category.includes("tryon") || category.includes("ai_tryon")) return "sparkles";
  if (category.includes("quota") || category.includes("ai_quota")) return "activity";
  if (category.includes("subscription") || category.includes("payment")) return "creditCard";
  if (category.includes("booking") || category.includes("reminder")) return "calendar";
  if (category.includes("wallet")) return "wallet";
  if (category.includes("security") || category.includes("account")) return "shield";
  return "bell";
}