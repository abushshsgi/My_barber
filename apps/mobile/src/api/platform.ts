import {
  createPlatformApiClient,
  type PlatformAbout,
  type PlatformReleaseDetail,
  type PlatformReleaseSummary,
  type PlatformReleasesPage,
} from "@mybarber/shared/platform-api";
import { API_BASE } from "./config";
import { fetchMobileUpdateCheck, type MobileUpdateCheck } from "./releases";

const client = createPlatformApiClient({ baseUrl: API_BASE });

export type { PlatformAbout, PlatformReleasesPage, PlatformReleaseSummary, PlatformReleaseDetail, MobileUpdateCheck };

export function fetchPlatformAbout(locale?: string) {
  return client.about(locale);
}

export function fetchPlatformReleases(params?: {
  page?: number;
  page_size?: number;
  locale?: string;
  component?: string;
  channel?: string;
}) {
  return client.releases(params);
}

export function fetchPlatformReleaseLatest(locale?: string) {
  return client.releaseLatest(locale);
}

export function fetchPlatformReleaseDetail(releaseId: number, locale?: string) {
  return client.releaseDetail(releaseId, locale);
}

export { fetchMobileUpdateCheck };