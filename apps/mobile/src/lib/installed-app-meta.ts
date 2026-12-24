import Constants from "expo-constants";
import { Platform } from "react-native";

export type InstalledAppMeta = {
  appName: string;
  version: string;
  build: string;
  buildNumber: number | null;
  osLabel: string;
  packageId: string;
  releaseChannel: string;
  isDevPreview: boolean;
};

export function readInstalledAppMeta(): InstalledAppMeta {
  const cfg = Constants.expoConfig;
  const appName = cfg?.name ?? "MySaloon";
  const version = cfg?.version ?? (Platform.OS === "web" ? "dev" : "—");
  const buildRaw =
    Platform.OS === "android"
      ? cfg?.android?.versionCode
      : (cfg?.ios as { buildNumber?: string | number } | undefined)?.buildNumber;
  const build = buildRaw != null ? String(buildRaw) : Platform.OS === "web" ? "preview" : "—";
  const buildNumber = /^\d+$/.test(build) ? Number(build) : null;
  const packageId =
    Platform.OS === "android"
      ? (cfg?.android?.package ?? "uz.mysaloon.mobile")
      : (cfg?.ios?.bundleIdentifier ?? "uz.mysaloon.mobile");
  const osLabel =
    Platform.OS === "web"
      ? "Web preview"
      : Platform.OS === "ios"
        ? `iOS ${String(Platform.Version)}`
        : `Android ${String(Platform.Version)}`;
  const releaseChannel =
    (Constants.expoConfig?.extra as { releaseChannel?: string } | undefined)?.releaseChannel ?? "stable";
  const isDevPreview = __DEV__ || Platform.OS === "web";
  return { appName, version, build, buildNumber, osLabel, packageId, releaseChannel, isDevPreview };
}

export function mobileReleaseComponent(): "mobile_android" | "mobile_ios" {
  return Platform.OS === "ios" ? "mobile_ios" : "mobile_android";
}