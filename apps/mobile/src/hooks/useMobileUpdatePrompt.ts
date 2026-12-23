import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { fetchMobileUpdateCheck, type MobileUpdateCheck } from "../api/releases";
import { shouldOfferStoreUpdate } from "@mybarber/shared/platform-api";

const DISMISS_KEY = "mysaloon.update.dismissed.version";

function readInstalledMeta() {
  const cfg = Constants.expoConfig;
  const version = cfg?.version ?? "0.0.0";
  const buildRaw =
    Platform.OS === "android"
      ? cfg?.android?.versionCode
      : (cfg?.ios as { buildNumber?: string | number } | undefined)?.buildNumber;
  const build = buildRaw != null && /^\d+$/.test(String(buildRaw)) ? Number(buildRaw) : undefined;
  return { version, build };
}

export function useMobileUpdatePrompt() {
  const { i18n } = useTranslation();
  const meta = useMemo(() => readInstalledMeta(), []);
  const platformKey = Platform.OS === "ios" ? "ios" : "android";
  const [update, setUpdate] = useState<MobileUpdateCheck | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [maintenance, setMaintenance] = useState(false);

  const check = useCallback(async () => {
    try {
      const res = await fetchMobileUpdateCheck({
        platform: platformKey,
        version: meta.version,
        build: meta.build,
        locale: i18n.language?.slice(0, 2) || "uz",
        channel: "stable",
      });
      setMaintenance(res.decision === "maintenance" || res.maintenance_mode);
      if (res.decision === "required_update" || res.update_required) {
        setUpdate(res);
        setSheetVisible(true);
        return res;
      }
      const dismissFor = await AsyncStorage.getItem(DISMISS_KEY);
      if (dismissFor === res.latest_version) {
        setUpdate(res);
        return res;
      }
      if (shouldOfferStoreUpdate(res.decision ?? "up_to_date")) {
        setUpdate(res);
        setSheetVisible(true);
      } else {
        setUpdate(res);
      }
      return res;
    } catch {
      return null;
    }
  }, [i18n.language, meta.build, meta.version, platformKey]);

  const dismissSheet = useCallback(async () => {
    if (update?.latest_version) {
      await AsyncStorage.setItem(DISMISS_KEY, update.latest_version);
    }
    setSheetVisible(false);
  }, [update?.latest_version]);

  useEffect(() => {
    void check();
  }, [check]);

  return {
    update,
    sheetVisible,
    maintenance,
    dismissSheet,
    refreshCheck: check,
  };
}