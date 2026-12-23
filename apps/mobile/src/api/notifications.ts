import { apiJson, qs } from "./client";

export type NotificationPreferencesApi = {
  push_enabled: boolean;
  ai_tryon_ready: boolean;
  ai_quota_warnings: boolean;
  marketing_updates: boolean;
  limit_notify: boolean;
  categories: Record<
    string,
    { push: boolean; supported: boolean; transactional?: boolean }
  >;
};

export async function fetchNotificationPreferences(): Promise<NotificationPreferencesApi> {
  return apiJson<NotificationPreferencesApi>("/api/v1/notifications/preferences/");
}

export async function patchNotificationPreferences(
  patch: Partial<NotificationPreferencesApi> & { limit_notify?: boolean },
): Promise<NotificationPreferencesApi> {
  return apiJson<NotificationPreferencesApi>("/api/v1/notifications/preferences/", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function markNotificationRead(id: number): Promise<void> {
  await apiJson(`/api/v1/notifications/${id}/read/`, { method: "POST" });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiJson("/api/v1/notifications/mark-all-read/", { method: "POST", body: "{}" });
}

export type NotificationsPage = {
  results: import("./user").ApiNotification[];
  next: string | null;
  count?: number;
};

export async function fetchNotificationsPage(page = 1): Promise<NotificationsPage> {
  const raw = await apiJson<NotificationsPage | import("./user").ApiNotification[]>(
    `/api/v1/notifications/${qs({ page, page_size: 30 })}`,
  );
  if (Array.isArray(raw)) {
    return { results: raw, next: null };
  }
  return raw;
}