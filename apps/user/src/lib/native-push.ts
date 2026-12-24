import { apiJson, hasValidUserSession } from "@/lib/api/client";

const VAPID = ((import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined) || "").trim();

const PUSH_TOKEN_PATH = "/api/v1/notifications/push-token/";
const STORED_TOKEN_KEY = "mysaloon.push.web_token";

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(STORED_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(STORED_TOKEN_KEY, token);
    else localStorage.removeItem(STORED_TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

/** Backend token'siz DELETE da foydalanuvchining barcha qurilmalaridagi token'larni o'chiradi. */
export function webPushTokenDeletePath(token: string | null | undefined): string | null {
  const clean = (token || "").trim();
  if (clean.length < 20 || clean.startsWith("ExponentPushToken")) return null;
  return `${PUSH_TOKEN_PATH}?token=${encodeURIComponent(clean)}`;
}

/** Ruxsat so'ramaydi: ruxsat yo'q bo'lsa bu brauzerda token ham ro'yxatdan o'tmagan. */
async function currentBrowserToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  if (!("Notification" in window) || Notification.permission !== "granted") return null;
  if (!VAPID) return null;
  try {
    const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
    const { getFirebaseApp } = await import("@/lib/firebase");
    if (!(await isSupported())) return null;
    const app = getFirebaseApp();
    if (!app) return null;
    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    return (
      (await getToken(getMessaging(app), {
        vapidKey: VAPID,
        serviceWorkerRegistration: registration,
      })) || null
    );
  } catch {
    return null;
  }
}

async function postPushToken(token: string): Promise<void> {
  await apiJson(PUSH_TOKEN_PATH, {
    method: "POST",
    body: JSON.stringify({
      token,
      platform: "web",
      device_name: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 120) : "web",
    }),
  });
  writeStoredToken(token);
}

/** Brauzerda ruxsat berilgan bo‘lsa FCM token yuboradi. Ruxsat so‘ramaydi. */
export async function registerPushNotifications(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!hasValidUserSession()) return;
  try {
    const token = await currentBrowserToken();
    if (token) await postPushToken(token);
  } catch {
    /* ruxsat/token yo‘q — inbox ishlayveradi */
  }
}

/** Bildirishnomalar sahifasidan: ruxsat so‘rash + token. */
export async function enableWebPush(): Promise<"granted" | "denied" | "default" | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  const perm =
    Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm === "granted") await registerPushNotifications();
  return perm;
}

export async function unregisterPushToken(): Promise<void> {
  if (!hasValidUserSession()) return;
  try {
    const path = webPushTokenDeletePath(readStoredToken() ?? (await currentBrowserToken()));
    if (!path) return;
    await apiJson(path, { method: "DELETE" });
    writeStoredToken(null);
  } catch {
    /* noop */
  }
}
