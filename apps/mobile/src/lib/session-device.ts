import type { ApiUserSession } from "../api/sessions";
import type { AppIconName } from "./app-icons";

export type SessionDeviceType = "phone" | "tablet" | "computer" | "unknown";

export type SessionDescription = {
  deviceName: string;
  deviceType: SessionDeviceType;
  deviceTypeLabel: string;
  icon: AppIconName;
  /** Faqat backend bergan ma'lumotdan — versiya backendda saqlanmaydi. */
  osLabel: string | null;
  clientLabel: string;
};

const DESKTOP_OS: Record<string, string> = {
  mac: "macOS",
  windows: "Windows",
  linux: "Linux",
};

function desktopOsFromName(name: string): string | null {
  const n = name.toLowerCase();
  for (const key of Object.keys(DESKTOP_OS)) {
    if (n.includes(key)) return DESKTOP_OS[key];
  }
  return null;
}

export function describeSession(session: ApiUserSession): SessionDescription {
  const deviceName = session.device_name?.trim() || "Noma'lum qurilma";
  const platform = (session.platform || "").toLowerCase();
  const nameLower = deviceName.toLowerCase();
  const isApp = session.client_kind === "capacitor";

  let osLabel: string | null = null;
  if (platform === "ios") osLabel = "iOS";
  else if (platform === "android") osLabel = "Android";
  else if (platform === "web") osLabel = desktopOsFromName(deviceName);

  let deviceType: SessionDeviceType = "unknown";
  if (nameLower === "ipad" || (nameLower.includes("ipad") && !nameLower.includes("iphone"))) {
    deviceType = "tablet";
  } else if (platform === "ios" || platform === "android" || nameLower.includes("mobil")) {
    deviceType = "phone";
  } else if (platform === "web" && osLabel) {
    deviceType = "computer";
  }

  const icon: AppIconName =
    deviceType === "phone"
      ? "smartphone"
      : deviceType === "tablet"
        ? "tablet"
        : deviceType === "computer"
          ? "laptop"
          : "monitorSmartphone";

  const deviceTypeLabel =
    deviceType === "phone"
      ? "Telefon"
      : deviceType === "tablet"
        ? "Planshet"
        : deviceType === "computer"
          ? "Kompyuter"
          : "Noma'lum";

  const version = session.app_version?.trim();
  const clientLabel = isApp
    ? version
      ? `MySaloon ilovasi ${version}`
      : "MySaloon ilovasi"
    : "Veb-brauzer";

  return { deviceName, deviceType, deviceTypeLabel, icon, osLabel, clientLabel };
}

const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

export function formatSessionTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (dayDiff === 0) return `Bugun, ${time}`;
  if (dayDiff === 1) return `Kecha, ${time}`;
  const mon = MONTHS[d.getMonth()] ?? "";
  if (d.getFullYear() === now.getFullYear()) return `${d.getDate()} ${mon}, ${time}`;
  return `${d.getDate()} ${mon} ${d.getFullYear()}, ${time}`;
}

export function cleanApiError(e: unknown, fallback = "Xatolik yuz berdi"): string {
  if (e instanceof Error && e.message) return e.message.replace(/^API \d+:\s*/, "");
  return fallback;
}
