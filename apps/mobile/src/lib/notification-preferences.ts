import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  fetchNotificationPreferences,
  patchNotificationPreferences,
  type NotificationPreferencesApi,
} from "../api/notifications";
import { patchMorphAiPrivacy } from "../api/ai";
import {
  readMorphChatPrefs,
  writeMorphChatPrefs,
  type MorphChatPrefs,
} from "./morph-chat-prefs";
import {
  readOsPushPermission,
  registerUserPushTokenIfGranted,
  requestOsPushPermission,
  unregisterUserPushTokens,
  type OsPushPermission,
} from "./user-push";

const PUSH_OPT_IN_KEY = "user_push_opt_in_v1";
const PREFS_CACHE_KEY = "notification_prefs_api_v1";

export type NotificationPreferences = {
  pushEnabled: boolean;
  aiLimitNotify: boolean;
  aiTryonReady: boolean;
  marketingUpdates: boolean;
  categories: NotificationPreferencesApi["categories"];
};

function mapApi(api: NotificationPreferencesApi): NotificationPreferences {
  return {
    pushEnabled: api.push_enabled,
    aiLimitNotify: api.ai_quota_warnings ?? api.limit_notify,
    aiTryonReady: api.ai_tryon_ready,
    marketingUpdates: api.marketing_updates,
    categories: api.categories ?? {},
  };
}

export async function readPushOptIn(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(PUSH_OPT_IN_KEY);
    if (raw == null) return true;
    return raw === "1";
  } catch {
    return true;
  }
}

export async function writePushOptIn(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(PUSH_OPT_IN_KEY, enabled ? "1" : "0");
}

async function cachePrefs(api: NotificationPreferencesApi): Promise<void> {
  await AsyncStorage.setItem(PREFS_CACHE_KEY, JSON.stringify(api));
}

async function peekCachedPrefs(): Promise<NotificationPreferences | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_CACHE_KEY);
    if (!raw) return null;
    return mapApi(JSON.parse(raw) as NotificationPreferencesApi);
  } catch {
    return null;
  }
}

export async function loadNotificationPreferences(): Promise<NotificationPreferences> {
  const localPush = await readPushOptIn();
  try {
    const remote = await fetchNotificationPreferences();
    await cachePrefs(remote);
    const mapped = mapApi(remote);
    return { ...mapped, pushEnabled: localPush && mapped.pushEnabled };
  } catch {
    const cached = await peekCachedPrefs();
    if (cached) return { ...cached, pushEnabled: localPush && cached.pushEnabled };
    const morph = await readMorphChatPrefs();
    return {
      pushEnabled: localPush,
      aiLimitNotify: morph.limitNotify,
      aiTryonReady: true,
      marketingUpdates: false,
      categories: {},
    };
  }
}

export async function setAiLimitNotify(enabled: boolean): Promise<MorphChatPrefs> {
  const base = await readMorphChatPrefs();
  const next = { ...base, limitNotify: enabled };
  await writeMorphChatPrefs(next);
  try {
    await patchNotificationPreferences({
      ai_quota_warnings: enabled,
      limit_notify: enabled,
    });
    await patchMorphAiPrivacy({ limit_notify: enabled });
    const remote = await fetchNotificationPreferences();
    await cachePrefs(remote);
  } catch {
    try {
      await patchMorphAiPrivacy({ limit_notify: enabled });
    } catch {
      /* offline */
    }
  }
  return next;
}

export async function setAiTryonReady(enabled: boolean): Promise<void> {
  await patchNotificationPreferences({ ai_tryon_ready: enabled });
  const remote = await fetchNotificationPreferences();
  await cachePrefs(remote);
}

export async function setMarketingUpdates(enabled: boolean): Promise<void> {
  await patchNotificationPreferences({ marketing_updates: enabled });
  const remote = await fetchNotificationPreferences();
  await cachePrefs(remote);
}

export async function setPushEnabled(
  enabled: boolean,
): Promise<{ permission: OsPushPermission; registered: boolean }> {
  await writePushOptIn(enabled);
  try {
    await patchNotificationPreferences({ push_enabled: enabled });
    const remote = await fetchNotificationPreferences();
    await cachePrefs(remote);
  } catch {
    /* server offline — local token ops continue */
  }
  if (!enabled) {
    await unregisterUserPushTokens();
    return { permission: await readOsPushPermission(), registered: false };
  }
  let permission = await readOsPushPermission();
  if (permission === "undetermined") {
    permission = await requestOsPushPermission();
  }
  if (permission !== "granted") {
    await unregisterUserPushTokens();
    return { permission, registered: false };
  }
  const registered = await registerUserPushTokenIfGranted();
  return { permission, registered };
}