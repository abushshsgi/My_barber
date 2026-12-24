import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  apiJson: vi.fn(),
  session: true,
  fcmToken: "fcm-browser-token-ABCDEFGHIJKLMNOP:xyz/1" as string | null,
}));

vi.mock("@/lib/api/client", () => ({
  apiJson: h.apiJson,
  hasValidUserSession: () => h.session,
}));
vi.mock("@/lib/firebase", () => ({ getFirebaseApp: () => ({}) }));
vi.mock("firebase/messaging", () => ({
  isSupported: async () => true,
  getMessaging: () => ({}),
  getToken: vi.fn(async () => h.fcmToken),
}));

const BARE_PATH = "/api/v1/notifications/push-token/";
const STORED_KEY = "mysaloon.push.web_token";

async function loadModule(vapid = "vapid-key") {
  vi.resetModules();
  vi.stubEnv("VITE_FIREBASE_VAPID_KEY", vapid);
  return import("./native-push");
}

function setPermission(permission: NotificationPermission) {
  const stub = { permission, requestPermission: vi.fn(async () => permission) };
  vi.stubGlobal("Notification", stub);
  Object.defineProperty(window, "Notification", { configurable: true, value: stub });
}

function deleteCalls() {
  return h.apiJson.mock.calls.filter(([, init]) => init?.method === "DELETE");
}

beforeEach(() => {
  h.apiJson.mockReset();
  h.apiJson.mockResolvedValue(undefined);
  h.session = true;
  h.fcmToken = "fcm-browser-token-ABCDEFGHIJKLMNOP:xyz/1";
  localStorage.clear();
  setPermission("granted");
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { register: vi.fn(async () => ({})) },
  });
});

describe("unregisterPushToken", () => {
  it("deletes only the token this browser registered", async () => {
    const mod = await loadModule();
    await mod.registerPushNotifications();
    setPermission("denied");

    await mod.unregisterPushToken();

    expect(deleteCalls()).toEqual([
      [`${BARE_PATH}?token=${encodeURIComponent(h.fcmToken!)}`, { method: "DELETE" }],
    ]);
    expect(localStorage.getItem(STORED_KEY)).toBeNull();
  });

  it("falls back to the current browser token without prompting", async () => {
    const mod = await loadModule();

    await mod.unregisterPushToken();

    expect(Notification.requestPermission).not.toHaveBeenCalled();
    expect(deleteCalls()).toHaveLength(1);
    expect(deleteCalls()[0][0]).toContain("?token=");
  });

  it("never sends a token-less DELETE when no token is known", async () => {
    setPermission("default");
    const mod = await loadModule();

    await mod.unregisterPushToken();

    expect(h.apiJson).not.toHaveBeenCalled();
  });

  it("never sends a token-less DELETE when Firebase returns no token", async () => {
    h.fcmToken = null;
    const mod = await loadModule();

    await mod.unregisterPushToken();

    expect(h.apiJson).not.toHaveBeenCalled();
  });

  it("does not touch a mobile Expo token even if one ends up in storage", async () => {
    localStorage.setItem(STORED_KEY, "ExponentPushToken[mobile-device]");
    const mod = await loadModule();

    await mod.unregisterPushToken();

    expect(h.apiJson).not.toHaveBeenCalled();
  });

  it("does nothing without a session", async () => {
    h.session = false;
    localStorage.setItem(STORED_KEY, h.fcmToken!);
    const mod = await loadModule();

    await mod.unregisterPushToken();

    expect(h.apiJson).not.toHaveBeenCalled();
  });
});

describe("webPushTokenDeletePath", () => {
  it("rejects empty, short and Expo tokens", async () => {
    const { webPushTokenDeletePath } = await loadModule();
    expect(webPushTokenDeletePath(null)).toBeNull();
    expect(webPushTokenDeletePath("   ")).toBeNull();
    expect(webPushTokenDeletePath("short")).toBeNull();
    expect(webPushTokenDeletePath("ExponentPushToken[abc-123-456-789-xyz]")).toBeNull();
  });

  it("url-encodes the FCM token", async () => {
    const { webPushTokenDeletePath } = await loadModule();
    expect(webPushTokenDeletePath(" fcm-token-ABCDEFGHIJKLMNOP:x/y ")).toBe(
      `${BARE_PATH}?token=${encodeURIComponent("fcm-token-ABCDEFGHIJKLMNOP:x/y")}`,
    );
  });
});
