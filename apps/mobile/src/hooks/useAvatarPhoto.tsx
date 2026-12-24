import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { clearMyAvatar, uploadMyAvatar } from "../api/user";
import { useAuth } from "../auth/AuthContext";
import { AppIcon } from "../components/ui/AppIcon";
import { AppText } from "../components/ui/AppText";
import { PressableFeedback } from "../components/ui/PressableFeedback";
import { PremiumBottomSheet } from "../components/ui/PremiumBottomSheet";
import { useMorphAppearance } from "../lib/MorphAppearanceContext";
import { SETTINGS_GROUP_BORDER, SETTINGS_GROUP_DIVIDER } from "../theme/settings-premium";
import { SPACING } from "../theme/mobile-tokens";
import { moderateScale, scale, verticalScale } from "../utils/responsive";

const MAX_BYTES = 5 * 1024 * 1024;

let cacheEpoch = 0;
const cacheListeners = new Set<() => void>();

function bumpAvatarCache() {
  cacheEpoch += 1;
  cacheListeners.forEach((fn) => fn());
}

/** Yuklangan rasm shu qurilmada darhol yangilansin, kesh eski URLni ushlab qolmasin. */
export function useAvatarCacheEpoch() {
  const [epoch, setEpoch] = useState(cacheEpoch);
  useEffect(() => {
    const fn = () => setEpoch(cacheEpoch);
    cacheListeners.add(fn);
    return () => {
      cacheListeners.delete(fn);
    };
  }, []);
  return epoch;
}

type ImageKind = "image/jpeg" | "image/png" | "image/webp";

type PendingAction =
  | { type: "camera" | "library" }
  | { type: "remove" }
  | null;

function normalizeType(name: string, mime?: string | null): ImageKind | null {
  const raw = (mime || "").split(";")[0].trim().toLowerCase();
  if (raw === "image/jpg" || raw === "image/pjpeg" || raw === "image/jpeg") return "image/jpeg";
  if (raw === "image/png") return "image/png";
  if (raw === "image/webp") return "image/webp";
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return null;
}

function fileMeta(name: string, mime?: string | null) {
  const type = normalizeType(name, mime);
  if (!type) return null;
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  return { name: `avatar.${ext}`, type };
}

/** Brauzer fayl oynasini foydalanuvchi bosishining o‘zida ochadi. */
function pickWebFile(camera: boolean): Promise<File | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(null);
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
    if (camera) input.setAttribute("capture", "environment");
    input.style.position = "fixed";
    input.style.left = "-9999px";
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => finish(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}

export function useAvatarPhoto(onUpdated?: () => void) {
  const { t } = useTranslation();
  const { user, refreshMe } = useAuth();
  const { colors: pal } = useMorphAppearance();
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const pendingAction = useRef<PendingAction>(null);
  const pickerLock = useRef(false);

  const sheetBorder = SETTINGS_GROUP_BORDER[pal.theme];
  const sheetDivider = SETTINGS_GROUP_DIVIDER[pal.theme];
  const sheetBg = pal.theme === "dark" ? pal.cardStrong : "#FFFFFF";
  const handleColor = pal.theme === "dark" ? "rgba(255,255,255,0.28)" : "rgba(17,17,17,0.18)";

  const fail = (message: string) => {
    Alert.alert(t("profile.avatarError"), message);
  };

  const sendBlob = async (blob: Blob, name: string, mime?: string | null) => {
    if (blob.size > MAX_BYTES) {
      fail(t("profile.avatarSize"));
      return;
    }
    const meta = fileMeta(name, mime || blob.type);
    if (!meta) {
      fail(t("profile.avatarType"));
      return;
    }
    setBusy(true);
    try {
      await uploadMyAvatar({ uri: "", name: meta.name, type: meta.type, blob });
      await refreshMe();
      bumpAvatarCache();
      onUpdated?.();
    } catch (error) {
      fail(error instanceof Error ? error.message : t("profile.avatarError"));
    } finally {
      setBusy(false);
      pickerLock.current = false;
    }
  };

  const sendUri = async (uri: string, mime?: string | null, size?: number | null) => {
    if (size && size > MAX_BYTES) {
      fail(t("profile.avatarSize"));
      return;
    }
    const meta = fileMeta(uri, mime);
    if (!meta) {
      fail(t("profile.avatarType"));
      return;
    }
    setBusy(true);
    try {
      await uploadMyAvatar({ uri, name: meta.name, type: meta.type });
      await refreshMe();
      bumpAvatarCache();
      onUpdated?.();
    } catch (error) {
      fail(error instanceof Error ? error.message : t("profile.avatarError"));
    } finally {
      setBusy(false);
      pickerLock.current = false;
    }
  };

  const pickNative = async (source: "library" | "camera") => {
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      fail(t("profile.avatarDenied"));
      return;
    }
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    await sendUri(asset.uri, asset.mimeType, asset.fileSize);
  };

  const runPendingAction = useCallback(async () => {
    const action = pendingAction.current;
    pendingAction.current = null;
    if (!action) {
      pickerLock.current = false;
      return;
    }
    if (action.type === "remove") {
      setBusy(true);
      try {
        await clearMyAvatar();
        await refreshMe();
        bumpAvatarCache();
        onUpdated?.();
      } catch (error) {
        fail(error instanceof Error ? error.message : t("profile.avatarError"));
      } finally {
        setBusy(false);
        pickerLock.current = false;
      }
      return;
    }
    if (Platform.OS === "web") {
      const file = await pickWebFile(action.type === "camera");
      if (file) await sendBlob(file, file.name, file.type);
      else pickerLock.current = false;
      return;
    }
    await pickNative(action.type);
  }, [onUpdated, refreshMe, t]);

  const queueAfterDismiss = (action: PendingAction) => {
    if (pickerLock.current || busy) return;
    pickerLock.current = true;
    pendingAction.current = action;
    setMenu(false);
  };

  const choose = (source: "library" | "camera") => {
    queueAfterDismiss({ type: source });
  };

  const remove = () => {
    queueAfterDismiss({ type: "remove" });
  };

  const openMenu = () => {
    if (busy || pickerLock.current) return;
    setMenu(true);
  };

  const closeMenu = () => setMenu(false);

  const picker = (
    <PremiumBottomSheet
      visible={menu}
      onClose={closeMenu}
      onDismissed={() => void runPendingAction()}
      backgroundColor={sheetBg}
      borderColor={sheetBorder}
      handleColor={handleColor}
    >
      <AppText variant="metadata" style={[styles.sheetTitle, { color: pal.muted }]}>
        {t("profile.avatarPick")}
      </AppText>
      <PressableFeedback
        style={styles.row}
        onPress={() => choose("camera")}
        accessibilityRole="button"
        disabled={pickerLock.current}
      >
        <AppIcon name="camera" size="settings" color={pal.fg} strokeVariant="ui" />
        <AppText variant="rowLabel" style={{ color: pal.fg }}>
          {t("profile.avatarTakePhoto")}
        </AppText>
      </PressableFeedback>
      <View style={[styles.divider, { backgroundColor: sheetDivider }]} />
      <PressableFeedback
        style={styles.row}
        onPress={() => choose("library")}
        accessibilityRole="button"
        disabled={pickerLock.current}
      >
        <AppIcon name="image" size="settings" color={pal.fg} strokeVariant="ui" />
        <AppText variant="rowLabel" style={{ color: pal.fg }}>
          {t("profile.avatarFromGallery")}
        </AppText>
      </PressableFeedback>
      {user?.avatar ? (
        <>
          <View style={[styles.divider, { backgroundColor: sheetDivider }]} />
          <PressableFeedback
            style={styles.row}
            onPress={() => remove()}
            accessibilityRole="button"
            disabled={pickerLock.current}
          >
            <AppIcon name="trash" size="settings" color={pal.destructive} strokeVariant="ui" />
            <AppText variant="rowLabel" style={{ color: pal.destructive }}>
              {t("profile.avatarRemove")}
            </AppText>
          </PressableFeedback>
        </>
      ) : null}
      <View style={[styles.divider, { backgroundColor: sheetDivider }]} />
      <PressableFeedback
        style={styles.row}
        onPress={closeMenu}
        accessibilityRole="button"
        disabled={pickerLock.current}
      >
        <AppText variant="rowLabel" style={[styles.cancelLabel, { color: pal.muted }]}>
          {t("common.cancel")}
        </AppText>
      </PressableFeedback>
    </PremiumBottomSheet>
  );

  return { busy, openMenu, picker };
}

const styles = StyleSheet.create({
  sheetTitle: {
    textAlign: "center",
    paddingBottom: verticalScale(SPACING.compact),
    paddingHorizontal: scale(SPACING.screen),
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
    paddingVertical: verticalScale(14),
    paddingHorizontal: scale(SPACING.screen),
    minHeight: verticalScale(48),
  },
  divider: {
    height: 1,
    marginHorizontal: scale(SPACING.screen),
  },
  cancelLabel: {
    flex: 1,
    textAlign: "center",
  },
});