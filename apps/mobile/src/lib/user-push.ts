import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Linking, Platform } from "react-native";
import { apiJson } from "../api/client";

const PUSH_TOKEN_STORAGE_KEY = "mysaloon:user_push_token";

function projectId(): string {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId || Constants.easConfig?.projectId || "";
}

export type OsPushPermission = "undetermined" | "granted" | "denied";

export async function readOsPushPermission(): Promise<OsPushPermission> {
  if (Platform.OS === "web") return "denied";
  try {
    const Notifications = await import("expo-notifications");
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return "granted";
    const deniedIos =
      Platform.OS === "ios" &&
      current.ios?.status === Notifications.IosAuthorizationStatus.DENIED;
    if (deniedIos || (current.canAskAgain === false && !current.granted)) return "denied";
    return "undetermined";
  } catch {
    return "denied";
  }
}

export async function openSystemNotificationSettings(): Promise<void> {
  if (Platform.OS === "ios") {
    await Linking.openSettings().catch(() => undefined);
    return;
  }
  if (Platform.OS === "android") {
    await Linking.openSettings().catch(() => undefined);
    return;
  }
}

/** Foydalanuvchi ruxsat berganidan keyin tokenni ro'yxatdan o'tkazish — avtomatik so'rov yo'q. */
export async function registerUserPushTokenIfGranted(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const permission = await readOsPushPermission();
  if (permission !== "granted") return false;

  let Notifications: typeof import("expo-notifications");
  try {
    Notifications = await import("expo-notifications");
  } catch {
    return false;
  }

  if (Platform.OS === "android") {
    const base = {
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250] as number[],
      sound: "default" as const,
      lightColor: "#FF7A00",
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      showBadge: true,
    };
    await Promise.all([
      Notifications.setNotificationChannelAsync("default", {
        ...base,
        name: "Mysaloon bildirishnomalari",
        description: "Bron, Morf AI natijalari va muhim yangiliklar",
      }),
      Notifications.setNotificationChannelAsync("wallet", {
        ...base,
        name: "Hamyon",
        description: "Hamyon to'ldirish va to'lovlar",
      }),
    ]).catch(() => undefined);
  }

  const id = projectId();
  if (!id) return false;
  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
    if (!token.startsWith("ExponentPushToken")) return false;
    await apiJson("/api/v1/notifications/push-token/", {
      method: "POST",
      body: JSON.stringify({ token, platform: Platform.OS }),
    });
    await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

export async function unregisterUserPushTokens(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY).catch(() => null);
    const path = stored
      ? `/api/v1/notifications/push-token/?token=${encodeURIComponent(stored)}`
      : "/api/v1/notifications/push-token/";
    await apiJson(path, { method: "DELETE" });
    await AsyncStorage.removeItem(PUSH_TOKEN_STORAGE_KEY).catch(() => undefined);
  } catch {
    /* offline */
  }
}

/** OS ruxsatini faqat foydalanuvchi harakatidan keyin so'rash. */
export async function requestOsPushPermission(): Promise<OsPushPermission> {
  if (Platform.OS === "web") return "denied";
  try {
    const Notifications = await import("expo-notifications");
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return "granted";
    if (!current.canAskAgain && !current.granted) return "denied";
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted ? "granted" : asked.canAskAgain ? "undetermined" : "denied";
  } catch {
    return "denied";
  }
}