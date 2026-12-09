/** DRF throttle va backend `retry_after` dan kutish vaqtini olish. */

const DRF_EXPECTED_SECONDS_RE =
  /expected available in (\d+(?:\.\d+)?)\s*seconds?/i;
const UZ_SECONDS_RE = /(\d+)\s*soniyadan keyin/i;
const UZ_MINUTES_RE = /(\d+)\s*daqiqadan keyin/i;

export function parseThrottleWaitFromDetail(detail: string): number | null {
  const text = detail.replace(/^API\s+\d+:\s*/i, "").trim();
  if (!text) return null;

  const drf = text.match(DRF_EXPECTED_SECONDS_RE);
  if (drf) {
    const n = Number(drf[1]);
    if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  }

  const uzSec = text.match(UZ_SECONDS_RE);
  if (uzSec) {
    const n = Number(uzSec[1]);
    if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  }

  const uzMin = text.match(UZ_MINUTES_RE);
  if (uzMin) {
    const n = Number(uzMin[1]);
    if (Number.isFinite(n) && n > 0) return Math.ceil(n * 60);
  }

  return null;
}

export function readRetryAfterFromResponseBody(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const raw = (body as { retry_after?: unknown }).retry_after;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return null;
  return Math.ceil(raw);
}

export function readRetryAfterFromHeader(
  headers: { get(name: string): string | null } | Headers,
): number | null {
  const raw = headers.get("Retry-After") ?? headers.get("retry-after");
  if (!raw) return null;
  const trimmed = raw.trim();
  const asNumber = Number(trimmed);
  if (Number.isFinite(asNumber) && asNumber > 0) return Math.ceil(asNumber);
  const asDate = Date.parse(trimmed);
  if (!Number.isNaN(asDate)) {
    const delta = Math.ceil((asDate - Date.now()) / 1000);
    return delta > 0 ? delta : null;
  }
  return null;
}

export function resolveRetryAfterSeconds(
  sources: {
    body?: unknown;
    detail?: string;
    header?: { get(name: string): string | null } | Headers;
    errRetryAfter?: number;
  },
): number | null {
  if (
    typeof sources.errRetryAfter === "number" &&
    Number.isFinite(sources.errRetryAfter) &&
    sources.errRetryAfter > 0
  ) {
    return Math.ceil(sources.errRetryAfter);
  }
  const fromBody = sources.body ? readRetryAfterFromResponseBody(sources.body) : null;
  if (fromBody) return fromBody;
  if (sources.header) {
    const fromHeader = readRetryAfterFromHeader(sources.header);
    if (fromHeader) return fromHeader;
  }
  if (sources.detail) {
    const fromDetail = parseThrottleWaitFromDetail(sources.detail);
    if (fromDetail) return fromDetail;
  }
  return null;
}