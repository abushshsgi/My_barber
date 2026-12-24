import { API_BASE, API_ORIGIN, apiUrl } from "./config";
import { getAccessToken, getRefreshToken, getSessionId, saveSession, clearSession } from "../auth/storage";
import i18n, { currentLang } from "../i18n/config";
import { friendlyNetworkError, translateApiDetail } from "../lib/network-error";
import { markOffline, markOnline } from "../lib/network-status";
import { resolveRetryAfterSeconds } from "../auth/throttle-retry";

export type Paginated<T> = {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results?: T[];
};

export function unwrapList<T>(body: T[] | Paginated<T> | null | undefined): T[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object" && Array.isArray(body.results)) {
    return body.results;
  }
  return [];
}

export function qs(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

function buildUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

let refreshPromise: Promise<string | null> | null = null;

export function accessTokenStale(token: string): boolean {
  const part = token.split(".")[1];
  if (!part) return false;
  try {
    const padded = part.replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded + "=".repeat((4 - (padded.length % 4)) % 4);
    const decode = globalThis.atob;
    if (typeof decode !== "function") return false;
    const json = JSON.parse(decode(pad)) as { exp?: number };
    if (typeof json.exp !== "number") return false;
    return json.exp * 1000 <= Date.now() + 20_000;
  } catch {
    return false;
  }
}

async function tryRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refresh = await getRefreshToken();
    if (!refresh) return null;
    try {
      const res = await fetch(apiUrl("/api/v1/auth/token/refresh/"), {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh }),
      });
      markOnline();
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        // Refresh token haqiqatan bekor — faqat shu holatda logout.
        await clearSession();
        return null;
      }
      if (!res.ok) return null;
      const data = (await res.json()) as { access: string; refresh?: string };
      await saveSession({
        access: data.access,
        refresh: data.refresh || refresh,
      });
      return data.access;
    } catch {
      // Internet yo'q / server javob bermadi — sessiya saqlanadi.
      markOffline();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

const PUBLIC_AUTH_PATHS = [
  "/auth/google",
  "/auth/phone/send-code",
  "/auth/phone/send-status",
  "/auth/phone/check",
  "/auth/phone/login",
  "/auth/phone/password-login",
  "/auth/phone/verify",
  "/auth/email/register",
  "/auth/email/login",
  "/auth/email/forgot",
  "/auth/email/reset",
  "/auth/email/verify-link",
  "/auth/email/send-code",
  "/auth/email/verify",
  "/auth/token/refresh",
];

function isAuthPath(path: string): boolean {
  return PUBLIC_AUTH_PATHS.some((p) => path.includes(p));
}

function copyRetryAfter(source: unknown, err: Error): Error {
  const retry = (source as { retryAfter?: number }).retryAfter;
  if (typeof retry === "number" && retry > 0) {
    (err as Error & { retryAfter?: number }).retryAfter = retry;
  }
  return err;
}

function isMultipartBody(body: BodyInit | null | undefined): boolean {
  if (!body || typeof body === "string") return false;
  if (typeof FormData !== "undefined" && body instanceof FormData) return true;
  const name = (body as { constructor?: { name?: string } }).constructor?.name;
  return name === "FormData";
}

/** Backend REST — Bearer token + 401 da refresh. */
export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = buildUrl(path);
  const method = (init?.method || "GET").toUpperCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": currentLang(),
    "X-Mysaloon-Client": "android",
    ...(init?.headers as Record<string, string> | undefined),
  };
  const isFormData = isMultipartBody(init?.body);
  // FormData: browser/RN sets multipart boundary — do not force JSON Content-Type.
  if (
    method !== "GET" &&
    method !== "HEAD" &&
    !headers["Content-Type"] &&
    !isFormData
  ) {
    headers["Content-Type"] = "application/json";
  }
  if (isFormData) {
    delete headers["Content-Type"];
  }

  if (!isAuthPath(path) && !headers.Authorization) {
    let token = await getAccessToken();
    if (token && accessTokenStale(token)) {
      token = (await tryRefresh()) ?? (await getAccessToken());
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    const sessionId = await getSessionId();
    if (sessionId) headers["X-Session-Id"] = sessionId;
  }

  try {
    let res = await fetch(url, {
      ...init,
      method,
      signal: init?.signal ?? controller.signal,
      headers,
    });

    markOnline();
    if (res.status === 401 && !isAuthPath(path)) {
      const next = await tryRefresh();
      if (next) {
        headers.Authorization = `Bearer ${next}`;
        res = await fetch(url, {
          ...init,
          method,
          signal: init?.signal ?? controller.signal,
          headers,
        });
      }
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let detail = text.slice(0, 200) || res.statusText;
      let retryAfter: number | undefined;
      try {
        const j = JSON.parse(text) as {
          detail?: string;
          message?: string;
          status?: string;
          code?: string;
          retry_after?: number;
        };
        if (typeof j.detail === "string") detail = j.detail;
        else if (typeof j.message === "string") detail = j.message;
        if (typeof j.code === "string" && j.code) {
          detail = translateApiDetail(detail, j.code);
        }
        retryAfter =
          resolveRetryAfterSeconds({
            body: j,
            detail,
            header: res.headers,
          }) ?? undefined;
      } catch {
        retryAfter =
          resolveRetryAfterSeconds({
            detail,
            header: res.headers,
          }) ?? undefined;
      }
      const gateway = res.status === 502 || res.status === 503 || res.status === 504;
      const specific =
        detail &&
        !detail.startsWith("<") &&
        !detail.startsWith("{") &&
        detail.length < 240 &&
        !/bad gateway|application failed to respond|upstream/i.test(detail);
      if (gateway && !specific) {
        throw new Error(i18n.t("errors.server"));
      }
      // API javob xatosi — alohida marker (catch da network bilan aralashtirilmasin).
      const err = new Error(
        detail.startsWith("API ") ? detail : `API ${res.status}: ${detail}`,
      );
      (err as Error & { isApiError?: boolean }).isApiError = true;
      if (retryAfter) (err as Error & { retryAfter?: number }).retryAfter = retryAfter;
      throw err;
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(i18n.t("errors.server"));
    }
    // Backend detail (4xx) — faqat texnik matnni tozalash, network deb o‘qimaslik.
    if (
      err instanceof Error &&
      ((err as Error & { isApiError?: boolean }).isApiError ||
        /^API\s+\d+:/i.test(err.message))
    ) {
      throw copyRetryAfter(err, new Error(friendlyNetworkError(err, API_BASE || API_ORIGIN)));
    }
    // Faqat haqiqiy network xatoliklarida offline deb belgilash
    if (
      err instanceof Error &&
      (/network request failed|failed to fetch|enotfound|getaddrinfo|unknownhostexception|no address associated/i.test(
        err.message,
      ) || err.message.includes("Network request failed"))
    ) {
      markOffline();
    }
    throw new Error(friendlyNetworkError(err, API_BASE || API_ORIGIN));
  } finally {
    clearTimeout(timer);
  }
}

export async function apiList<T>(path: string): Promise<T[]> {
  const body = await apiJson<T[] | Paginated<T>>(path);
  return unwrapList(body);
}

/**
 * Raw fetch — 202 Accepted (try-on job) uchun.
 * `timeoutMs` default 120s (AI uzoq ishlashi mumkin).
 */
export async function apiFetch(
  path: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<Response> {
  const url = buildUrl(path);
  const method = (init?.method || "GET").toUpperCase();
  const timeoutMs = init?.timeoutMs ?? 120_000;
  const { timeoutMs: _timeoutMs, ...fetchInit } = init ?? {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": currentLang(),
    ...(fetchInit.headers as Record<string, string> | undefined),
  };
  const isFormData = isMultipartBody(fetchInit.body);
  if (
    method !== "GET" &&
    method !== "HEAD" &&
    !headers["Content-Type"] &&
    !isFormData
  ) {
    headers["Content-Type"] = "application/json";
  }
  if (isFormData) delete headers["Content-Type"];

  if (!isAuthPath(path) && !headers.Authorization) {
    let token = await getAccessToken();
    if (token && accessTokenStale(token)) {
      token = (await tryRefresh()) ?? (await getAccessToken());
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    const sessionId = await getSessionId();
    if (sessionId) headers["X-Session-Id"] = sessionId;
  }

  try {
    let res = await fetch(url, {
      ...fetchInit,
      method,
      signal: fetchInit.signal ?? controller.signal,
      headers,
    });

    markOnline();
    if (res.status === 401 && !isAuthPath(path)) {
      const next = await tryRefresh();
      if (next) {
        headers.Authorization = `Bearer ${next}`;
        res = await fetch(url, {
          ...fetchInit,
          method,
          signal: fetchInit.signal ?? controller.signal,
          headers,
        });
      }
    }
    return res;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(i18n.t("errors.server"));
    }
    // Faqat haqiqiy network xatoliklarida offline deb belgilash
    if (
      err instanceof Error &&
      (/network request failed|failed to fetch|enotfound|getaddrinfo|unknownhostexception|no address associated/i.test(
        err.message,
      ) || err.message.includes("Network request failed"))
    ) {
      markOffline();
    }
    throw new Error(friendlyNetworkError(err, API_BASE || API_ORIGIN));
  } finally {
    clearTimeout(timer);
  }
}

export { API_BASE };
