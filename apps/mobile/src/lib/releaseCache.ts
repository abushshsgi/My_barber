import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PlatformAbout, PlatformReleasesPage } from "../api/platform";

const ABOUT_KEY = "mysaloon.platform.about.v1";
const RELEASES_KEY = "mysaloon.platform.releases.v1";

export async function readCachedAbout(): Promise<PlatformAbout | null> {
  try {
    const raw = await AsyncStorage.getItem(ABOUT_KEY);
    return raw ? (JSON.parse(raw) as PlatformAbout) : null;
  } catch {
    return null;
  }
}

export async function writeCachedAbout(data: PlatformAbout) {
  try {
    await AsyncStorage.setItem(ABOUT_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

export async function readCachedReleases(): Promise<PlatformReleasesPage | null> {
  try {
    const raw = await AsyncStorage.getItem(RELEASES_KEY);
    return raw ? (JSON.parse(raw) as PlatformReleasesPage) : null;
  } catch {
    return null;
  }
}

export async function writeCachedReleases(data: PlatformReleasesPage) {
  try {
    await AsyncStorage.setItem(RELEASES_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}