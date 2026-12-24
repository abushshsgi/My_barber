import Constants from "expo-constants";
import { Platform } from "react-native";
import { apiJson } from "../api/client";
import { emitWalletTopUp } from "./wallet-topup-live";

type PushData = Record<string, unknown>;

const PUSH_TOKEN_PATH = "/api/v1/notifications/push-token/";

let registeredToken: string | null = null;

function projectId(): string {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId || Constants.easConfig?.projectId || "";
}

function readData(raw: unknown): PushData {
  if (!raw || typeof raw !== "object") return {};
  return raw as PushData;
}

function publishTopUp(seen: Set<string>, data: PushData) {
  if (String(data.type || "") !== "wallet_topup") return;
  const depositId = String(data.deposit_id || data.entry_id || "");
  if (!depositId || seen.has(depositId)) return;
  seen.add(depositId);
  emitWalletTopUp({ depositId, amount: String(data.amount || "") });
}

/** Backend token'siz DELETE da foydalanuvchining barcha qurilmalaridagi token'larni o'chiradi. */
export function pushTokenDeletePath(token: string): string | null {
  const clean = token.trim();
  if (!clean.startsWith("ExponentPushToken")) return null;
  return `${PUSH_TOKEN_PATH}?token=${encodeURIComponent(clean)}`;
}

/** Ruxsat so'ramaydi: ruxsat yo'q bo'lsa bu qurilmada token ham ro'yxatdan o'tmagan. */
async function currentDeviceToken(): Promise<string | null> {
  try {
    const Notifications = await import("expo-notifications");
    const id = projectId();
    if (!id || !(await Notifications.getPermissionsAsync()).granted) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
  } catch {
    return null;
  }
}

/** Chiqishda sessiya hali tirik bo'lganda chaqiriladi — aks holda backend 401 qaytaradi. */
export async function unregisterUserPushTokens(): Promise<void> {
  if (Platform.OS === "web") return;
  const path = pushTokenDeletePath(registeredToken ?? (await currentDeviceToken()) ?? "");
  if (!path) return;
  await apiJson(path, { method: "DELETE" });
  registeredToken = null;
}

/** Ilova yopiq bo'lsa ham tizim pushi uchun Expo token. OTP emas. */
export async function startUserPush(seen: Set<string>): Promise<() => void> {
  if (Platform.OS === "web") return () => {};
  let Notifications: typeof import("expo-notifications");
  try {
    Notifications = await import("expo-notifications");
  } catch {
    return () => {};
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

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

  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  const id = projectId();
  if (granted && id) {
    try {
      const token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
      if (token.startsWith("ExponentPushToken")) {
        await apiJson(PUSH_TOKEN_PATH, {
          method: "POST",
          body: JSON.stringify({ token, platform: Platform.OS }),
        });
        registeredToken = token;
      }
    } catch {
      /* simulyator yoki ruxsat yo'q */
    }
  }

  const last = await Notifications.getLastNotificationResponseAsync();
  if (last) publishTopUp(seen, readData(last.notification.request.content.data));
  await Notifications.clearLastNotificationResponseAsync();

  const received = Notifications.addNotificationReceivedListener((notification) => {
    publishTopUp(seen, readData(notification.request.content.data));
  });
  const opened = Notifications.addNotificationResponseReceivedListener((response) => {
    publishTopUp(seen, readData(response.notification.request.content.data));
  });

  return () => {
    received.remove();
    opened.remove();
  };
}
