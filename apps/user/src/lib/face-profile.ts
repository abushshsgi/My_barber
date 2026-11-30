import type { FaceShapeKey, HairTypeKey } from "@/components/ai-style/ai-style-shared";
import { safeLocalStorageSet, stripDataUrlForStorage } from "@/lib/storage-quota";

const FACE_PROFILE_KEY_PREFIX = "mysaloon.ai.faceProfile";
const FACE_HISTORY_KEY_PREFIX = "mysaloon.ai.faceHistory";
const LEGACY_FACE_PROFILE_KEY = "mysaloon.ai.faceProfile";
const LEGACY_FACE_HISTORY_KEY = "mysaloon.ai.faceHistory";
const FACE_HISTORY_MAX = 40;

/** Joriy sessiya — selfi data URL faqat xotirada, serverga POST dan keyin /media URL. */
const sessionFaceHistory = new Map<number, FaceProfileHistoryEntry[]>();
export const FACE_HISTORY_UPDATED_EVENT = "mysaloon:face-history-updated";

const USER_KEY = "mysaloon.auth.user";

export type SavedFaceProfile = {
  faceShapeKey: FaceShapeKey;
  hairTypeKey?: HairTypeKey;
  ratios: {
    widthToHeight: number;
    jawToForehead: number;
  };
  scannedAt: string;
  source: "camera_scan" | "ai_analysis";
};

export type FaceProfileHistoryEntry = {
  id: string;
  photoDataUrl: string;
  faceShapeKey?: FaceShapeKey;
  hairTypeKey?: HairTypeKey;
  scannedAt: string;
  source: "camera_scan" | "ai_analysis" | "gallery";
};

function profileKey(userId: number) {
  return `${FACE_PROFILE_KEY_PREFIX}:${userId}`;
}

function historyKey(userId: number) {
  return `${FACE_HISTORY_KEY_PREFIX}:${userId}`;
}

export function getActiveUserId(): number | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: number };
    return typeof parsed.id === "number" ? parsed.id : null;
  } catch {
    return null;
  }
}

function clearLegacyFaceStorage() {
  localStorage.removeItem(LEGACY_FACE_HISTORY_KEY);
  localStorage.removeItem(LEGACY_FACE_PROFILE_KEY);
}

function hasLegacyFaceStorage(): boolean {
  return Boolean(
    localStorage.getItem(LEGACY_FACE_HISTORY_KEY) || localStorage.getItem(LEGACY_FACE_PROFILE_KEY),
  );
}

function migrateLegacyToScoped(userId: number) {
  const scopedHistory = historyKey(userId);
  if (!localStorage.getItem(scopedHistory)) {
    const legacyHistory = localStorage.getItem(LEGACY_FACE_HISTORY_KEY);
    if (legacyHistory) localStorage.setItem(scopedHistory, legacyHistory);
  }
  const scopedProfile = profileKey(userId);
  if (!localStorage.getItem(scopedProfile)) {
    const legacyProfile = localStorage.getItem(LEGACY_FACE_PROFILE_KEY);
    if (legacyProfile) localStorage.setItem(scopedProfile, legacyProfile);
  }
  clearLegacyFaceStorage();
}

export type PrepareFaceStorageOptions = {
  /** Session restore — claim orphan legacy from a pre-isolation app version. */
  allowLegacyClaim?: boolean;
};

export function prepareFaceProfileStorageForUser(
  userId: number,
  options: PrepareFaceStorageOptions = {},
) {
  try {
    if (!hasLegacyFaceStorage()) return;
    if (options.allowLegacyClaim) {
      migrateLegacyToScoped(userId);
      return;
    }
    // Fresh login: leftover legacy may belong to a previous account on this device.
    clearLegacyFaceStorage();
  } catch {
    /* noop */
  }
}

/** Call on logout while the active user id is still known. */
export function migrateFaceProfileOnLogout(userId: number) {
  try {
    if (!hasLegacyFaceStorage()) return;
    migrateLegacyToScoped(userId);
  } catch {
    /* noop */
  }
}

export function saveFaceProfile(profile: SavedFaceProfile, userId?: number) {
  const uid = userId ?? getActiveUserId();
  if (!uid) return;
  try {
    localStorage.setItem(profileKey(uid), JSON.stringify(profile));
  } catch {
    /* noop */
  }
}

export function loadFaceProfile(userId?: number): SavedFaceProfile | null {
  const uid = userId ?? getActiveUserId();
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(profileKey(uid));
    if (!raw) return null;
    return JSON.parse(raw) as SavedFaceProfile;
  } catch {
    return null;
  }
}

function readFaceHistoryUrlCache(userId: number): FaceProfileHistoryEntry[] {
  try {
    const raw = localStorage.getItem(historyKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FaceProfileHistoryEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, FACE_HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

export function loadFaceProfileHistory(userId?: number): FaceProfileHistoryEntry[] {
  const uid = userId ?? getActiveUserId();
  if (!uid) return [];
  const session = sessionFaceHistory.get(uid);
  if (session?.length) return session.slice(0, FACE_HISTORY_MAX);
  return readFaceHistoryUrlCache(uid);
}

function compactFaceHistoryForStorage(
  entries: FaceProfileHistoryEntry[],
): FaceProfileHistoryEntry[] {
  return entries.slice(0, FACE_HISTORY_MAX).map((entry) => ({
    ...entry,
    photoDataUrl: stripDataUrlForStorage(entry.photoDataUrl) ?? "",
  }));
}

function persistFaceProfileHistory(userId: number, entries: FaceProfileHistoryEntry[]) {
  const slice = entries.slice(0, FACE_HISTORY_MAX);
  sessionFaceHistory.set(userId, slice);
  const key = historyKey(userId);
  const urlOnly = compactFaceHistoryForStorage(slice);
  if (safeLocalStorageSet(key, JSON.stringify(urlOnly))) {
    window.dispatchEvent(new Event(FACE_HISTORY_UPDATED_EVENT));
  }
}

export function syncFaceProfileHistoryCache(userId: number, entries: FaceProfileHistoryEntry[]) {
  try {
    const server = entries.slice(0, FACE_HISTORY_MAX);
    const local = loadFaceProfileHistory(userId);
    const serverIds = new Set(server.map((e) => e.id));
    const now = Date.now();
    // Keep optimistic local rows (data URLs / temp ids) until POST finishes.
    const pending = local.filter((entry) => {
      if (serverIds.has(entry.id)) return false;
      if (/^\d+$/.test(entry.id)) return false;
      if (!entry.photoDataUrl) return false;
      const scanned = Date.parse(entry.scannedAt);
      if (!Number.isFinite(scanned)) return entry.photoDataUrl.startsWith("data:");
      return now - scanned < 90_000;
    });
    persistFaceProfileHistory(userId, [...pending, ...server].slice(0, FACE_HISTORY_MAX));
  } catch {
    /* noop */
  }
}

/** Soft-upsert after a successful POST — avoids wiping pending local rows. */
export function upsertFaceProfileHistoryEntry(entry: FaceProfileHistoryEntry, userId?: number) {
  const uid = userId ?? getActiveUserId();
  if (!uid) return;
  try {
    const list = loadFaceProfileHistory(uid).filter(
      (item) =>
        item.id !== entry.id &&
        !(
          item.photoDataUrl.startsWith("data:") &&
          entry.photoDataUrl &&
          item.scannedAt === entry.scannedAt
        ),
    );
    // Drop the most recent optimistic data-URL twin (same source, within a few seconds).
    const entryAt = Date.parse(entry.scannedAt);
    const withoutTwin = list.filter((item) => {
      if (!item.photoDataUrl.startsWith("data:")) return true;
      if (item.source !== entry.source) return true;
      const at = Date.parse(item.scannedAt);
      if (!Number.isFinite(at) || !Number.isFinite(entryAt)) return true;
      return Math.abs(at - entryAt) > 15_000;
    });
    persistFaceProfileHistory(uid, [entry, ...withoutTwin].slice(0, FACE_HISTORY_MAX));
  } catch {
    /* noop */
  }
}

export function appendFaceProfileHistory(
  entry: Omit<FaceProfileHistoryEntry, "id">,
  userId?: number,
) {
  const uid = userId ?? getActiveUserId();
  if (!uid) return;
  try {
    const next: FaceProfileHistoryEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    };
    persistFaceProfileHistory(uid, [next, ...loadFaceProfileHistory(uid)]);
  } catch {
    /* noop */
  }
}

export function enrichLatestFaceProfileHistory(
  photoDataUrl: string,
  patch: Partial<
    Pick<FaceProfileHistoryEntry, "faceShapeKey" | "hairTypeKey" | "source" | "scannedAt">
  >,
  userId?: number,
) {
  const uid = userId ?? getActiveUserId();
  if (!uid) return;
  try {
    const list = loadFaceProfileHistory(uid);
    if (!list.length || list[0].photoDataUrl !== photoDataUrl) return;
    list[0] = { ...list[0], ...patch };
    persistFaceProfileHistory(uid, list);
  } catch {
    /* noop */
  }
}

export function clearFaceProfileForUser(userId: number) {
  try {
    sessionFaceHistory.delete(userId);
    localStorage.removeItem(profileKey(userId));
    localStorage.removeItem(historyKey(userId));
    window.dispatchEvent(new Event(FACE_HISTORY_UPDATED_EVENT));
  } catch {
    /* noop */
  }
}

export function clearFaceProfile() {
  const uid = getActiveUserId();
  if (uid) clearFaceProfileForUser(uid);
}
