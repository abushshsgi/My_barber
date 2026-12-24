import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  platform: { OS: "android" },
  apiJson: vi.fn(),
  granted: true,
  deviceToken: "ExponentPushToken[device-A]",
}));

vi.mock("react-native", () => ({ Platform: h.platform }));
vi.mock("expo-constants", () => ({
  default: { expoConfig: { extra: { eas: { projectId: "proj-1" } } } },
}));
vi.mock("../api/client", () => ({ apiJson: h.apiJson }));
vi.mock("../lib/wallet-topup-live", () => ({ emitWalletTopUp: vi.fn() }));
vi.mock("expo-notifications", () => ({
  AndroidImportance: { MAX: 5 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(async () => undefined),
  getPermissionsAsync: vi.fn(async () => ({ granted: h.granted })),
  requestPermissionsAsync: vi.fn(async () => ({ granted: h.granted })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: h.deviceToken })),
  getLastNotificationResponseAsync: vi.fn(async () => null),
  clearLastNotificationResponseAsync: vi.fn(async () => undefined),
  addNotificationReceivedListener: vi.fn(() => ({ remove: vi.fn() })),
  addNotificationResponseReceivedListener: vi.fn(() => ({ remove: vi.fn() })),
}));

const BARE_PATH = "/api/v1/notifications/push-token/";

async function loadModule() {
  vi.resetModules();
  return import("../lib/register-user-push");
}

function deleteCalls() {
  return h.apiJson.mock.calls.filter(([, init]) => init?.method === "DELETE");
}

describe("unregisterUserPushTokens", () => {
  beforeEach(() => {
    h.apiJson.mockReset();
    h.apiJson.mockResolvedValue(undefined);
    h.platform.OS = "android";
    h.granted = true;
    h.deviceToken = "ExponentPushToken[device-A]";
  });

  it("deletes only the token this device registered", async () => {
    const mod = await loadModule();
    const stop = await mod.startUserPush(new Set());
    stop();

    await mod.unregisterUserPushTokens();

    expect(deleteCalls()).toEqual([
      [
        `${BARE_PATH}?token=${encodeURIComponent("ExponentPushToken[device-A]")}`,
        { method: "DELETE" },
      ],
    ]);
  });

  it("falls back to the current device token without prompting for permission", async () => {
    const mod = await loadModule();
    const Notifications = await import("expo-notifications");

    await mod.unregisterUserPushTokens();

    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(deleteCalls()).toHaveLength(1);
    expect(deleteCalls()[0][0]).toContain("?token=");
  });

  it("never sends a token-less DELETE that would wipe other devices", async () => {
    h.granted = false;
    const mod = await loadModule();

    await mod.unregisterUserPushTokens();

    expect(deleteCalls()).toHaveLength(0);
    expect(h.apiJson).not.toHaveBeenCalledWith(BARE_PATH, expect.anything());
  });

  it("skips when the device token is not an Expo token", async () => {
    h.deviceToken = "";
    const mod = await loadModule();

    await mod.unregisterUserPushTokens();

    expect(deleteCalls()).toHaveLength(0);
  });

  it("does nothing on web", async () => {
    h.platform.OS = "web";
    const mod = await loadModule();

    await mod.unregisterUserPushTokens();

    expect(h.apiJson).not.toHaveBeenCalled();
  });
});

describe("pushTokenDeletePath", () => {
  it("returns null for empty or foreign tokens", async () => {
    const { pushTokenDeletePath } = await loadModule();
    expect(pushTokenDeletePath("")).toBeNull();
    expect(pushTokenDeletePath("   ")).toBeNull();
    expect(pushTokenDeletePath("fcm-token-1234567890")).toBeNull();
  });

  it("url-encodes the Expo token", async () => {
    const { pushTokenDeletePath } = await loadModule();
    expect(pushTokenDeletePath(" ExponentPushToken[a b] ")).toBe(
      `${BARE_PATH}?token=ExponentPushToken%5Ba%20b%5D`,
    );
  });
});
