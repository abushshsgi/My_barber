import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_KEY = "mybarber_user_access";
const REFRESH_KEY = "mybarber_user_refresh";
const SESSION_KEY = "mybarber_user_session_id";
const USER_KEY = "mysaloon.auth.user";
const LAST_PHONE_KEY = "mysaloon.auth.lastPhone";

const SECURE_CHUNK = 1800;

function secureStoreAvailable(): boolean {
  return Platform.OS === "ios" || Platform.OS === "android";
}

async function readSecure(key: string): Promise<string | null> {
  if (!secureStoreAvailable()) return null;
  try {
    const countRaw = await SecureStore.getItemAsync(`${key}.n`);
    const count = countRaw ? Number(countRaw) : 0;
    if (!count || Number.isNaN(count)) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`);
      if (part == null) return null;
      parts.push(part);
    }
    return parts.join("");
  } catch {
    return null;
  }
}

async function writeSecure(key: string, value: string): Promise<boolean> {
  if (!secureStoreAvailable()) return false;
  try {
    const count = Math.max(1, Math.ceil(value.length / SECURE_CHUNK));
    const previousRaw = await SecureStore.getItemAsync(`${key}.n`);
    const previous = previousRaw ? Number(previousRaw) : 0;
    for (let i = 0; i < count; i += 1) {
      await SecureStore.setItemAsync(
        `${key}.${i}`,
        value.slice(i * SECURE_CHUNK, (i + 1) * SECURE_CHUNK),
      );
    }
    await SecureStore.setItemAsync(`${key}.n`, String(count));
    for (let i = count; i < previous; i += 1) {
      await SecureStore.deleteItemAsync(`${key}.${i}`).catch(() => undefined);
    }
    return true;
  } catch {
    return false;
  }
}

async function deleteSecure(key: string): Promise<void> {
  if (!secureStoreAvailable()) return;
  try {
    const previousRaw = await SecureStore.getItemAsync(`${key}.n`);
    const previous = previousRaw ? Number(previousRaw) : 0;
    await SecureStore.deleteItemAsync(`${key}.n`).catch(() => undefined);
    for (let i = 0; i < previous; i += 1) {
      await SecureStore.deleteItemAsync(`${key}.${i}`).catch(() => undefined);
    }
  } catch {
    // SecureStore can be unavailable in Expo Go web or a broken keychain.
  }
}

/**
 * Access and refresh tokens live in the platform keychain when it is available.
 * Existing AsyncStorage copies are read once, moved, then deleted.
 */
async function setItem(key: string, value: string) {
  const stored = await writeSecure(key, value);
  if (stored) {
    await AsyncStorage.removeItem(key);
    return;
  }
  await AsyncStorage.setItem(key, value);
}

async function getItem(key: string): Promise<string | null> {
  const secure = await readSecure(key);
  if (secure) return secure;
  const legacy = await AsyncStorage.getItem(key);
  if (legacy && (await writeSecure(key, legacy))) {
    await AsyncStorage.removeItem(key);
  }
  return legacy;
}

async function deleteItem(key: string) {
  await Promise.all([deleteSecure(key), AsyncStorage.removeItem(key)]);
}

export type StoredUser = {
  id: number;
  phone?: string | null;
  name?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  birth_year?: number | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  onboarding_completed?: boolean;
  require_profile_location?: boolean;
};

export async function saveSession(payload: {
  access: string;
  refresh: string;
  session_id?: number | string | null;
  user?: StoredUser | null;
}) {
  await setItem(ACCESS_KEY, payload.access);
  await setItem(REFRESH_KEY, payload.refresh);
  if (payload.session_id != null) {
    await setItem(SESSION_KEY, String(payload.session_id));
  }
  if (payload.user) {
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(payload.user));
  }
}

export async function clearSession() {
  await Promise.all([
    deleteItem(ACCESS_KEY),
    deleteItem(REFRESH_KEY),
    deleteItem(SESSION_KEY),
    AsyncStorage.removeItem(USER_KEY),
  ]);
}

export async function getAccessToken() {
  return getItem(ACCESS_KEY);
}

export async function getRefreshToken() {
  return getItem(REFRESH_KEY);
}

export async function getSessionId(): Promise<string | null> {
  return getItem(SESSION_KEY);
}

export async function getStoredUser(): Promise<StoredUser | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export async function setLastPhone(phone: string) {
  await AsyncStorage.setItem(LAST_PHONE_KEY, phone);
}

export async function getLastPhone() {
  return (await AsyncStorage.getItem(LAST_PHONE_KEY)) || "";
}
