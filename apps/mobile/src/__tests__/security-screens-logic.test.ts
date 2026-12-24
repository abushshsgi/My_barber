import type { ApiUserSession } from "../api/sessions";
import { validatePasswordForm } from "../lib/password-rules";
import { cleanApiError, describeSession, formatSessionTime } from "../lib/session-device";

function session(over: Partial<ApiUserSession>): ApiUserSession {
  return {
    id: 1,
    device_name: "",
    platform: "unknown",
    client_kind: "web",
    app_version: "",
    ip_address: null,
    last_seen_at: "2026-12-24T10:00:00Z",
    created_at: "2026-12-20T10:00:00Z",
    is_current: false,
    ...over,
  };
}

describe("validatePasswordForm", () => {
  it("requires current password only when changing", () => {
    const base = { current: "", next: "longenough1", confirm: "longenough1" };
    expect(validatePasswordForm({ ...base, requireCurrent: true }).current).toBeTruthy();
    expect(validatePasswordForm({ ...base, requireCurrent: false })).toEqual({});
  });

  it("applies backend 8-char minimum after trimming", () => {
    const r = validatePasswordForm({ requireCurrent: false, current: "", next: " 1234567 ", confirm: " 1234567 " });
    expect(r.next).toContain("8");
    expect(
      validatePasswordForm({ requireCurrent: false, current: "", next: "12345678", confirm: "12345678" }),
    ).toEqual({});
  });

  it("flags mismatched and empty confirmation", () => {
    expect(
      validatePasswordForm({ requireCurrent: false, current: "", next: "12345678", confirm: "" }).confirm,
    ).toBeTruthy();
    expect(
      validatePasswordForm({ requireCurrent: false, current: "", next: "12345678", confirm: "12345679" })
        .confirm,
    ).toBe("Parollar mos kelmadi.");
  });
});

describe("describeSession", () => {
  it("native iOS app session", () => {
    const d = describeSession(
      session({ device_name: "MySaloon App (ios)", platform: "ios", client_kind: "capacitor", app_version: "1.4.0" }),
    );
    expect(d.deviceType).toBe("phone");
    expect(d.icon).toBe("smartphone");
    expect(d.osLabel).toBe("iOS");
    expect(d.clientLabel).toBe("MySaloon ilovasi 1.4.0");
  });

  it("desktop web session derives OS from backend device name only", () => {
    const d = describeSession(session({ device_name: "Windows", platform: "web" }));
    expect(d.deviceType).toBe("computer");
    expect(d.osLabel).toBe("Windows");
    expect(d.clientLabel).toBe("Veb-brauzer");
  });

  it("does not invent data for unknown sessions", () => {
    const d = describeSession(session({ device_name: "", platform: "unknown" }));
    expect(d.deviceName).toBe("Noma'lum qurilma");
    expect(d.deviceType).toBe("unknown");
    expect(d.osLabel).toBeNull();
  });
});

describe("formatSessionTime", () => {
  const now = new Date(2026, 11, 24, 18, 0);
  it("formats today / yesterday / older", () => {
    expect(formatSessionTime(new Date(2026, 11, 24, 9, 5).toISOString(), now)).toBe("Bugun, 09:05");
    expect(formatSessionTime(new Date(2026, 11, 23, 21, 0).toISOString(), now)).toBe("Kecha, 21:00");
    expect(formatSessionTime(new Date(2026, 2, 3, 8, 0).toISOString(), now)).toBe("3 mart, 08:00");
    expect(formatSessionTime(new Date(2025, 0, 1, 8, 0).toISOString(), now)).toBe("1 yanvar 2025, 08:00");
  });
});

describe("cleanApiError", () => {
  it("strips API status prefix", () => {
    expect(cleanApiError(new Error("API 400: Joriy parol noto'g'ri."))).toBe("Joriy parol noto'g'ri.");
    expect(cleanApiError("x", "fallback")).toBe("fallback");
  });
});
