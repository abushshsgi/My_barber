import { readRetryAfter } from "../auth/auth-errors";
import {
  parseThrottleWaitFromDetail,
  readRetryAfterFromHeader,
  resolveRetryAfterSeconds,
} from "../auth/throttle-retry";

describe("throttle retry parsing", () => {
  it("parses DRF english throttle detail", () => {
    expect(
      parseThrottleWaitFromDetail(
        "Request was throttled. Expected available in 885 seconds.",
      ),
    ).toBe(885);
  });

  it("parses API-prefixed throttle errors", () => {
    expect(
      readRetryAfter(
        new Error("API 429: Request was throttled. Expected available in 42 seconds."),
      ),
    ).toBe(42);
  });

  it("prefers json retry_after over detail text", () => {
    expect(
      resolveRetryAfterSeconds({
        body: { retry_after: 60, detail: "Expected available in 885 seconds." },
        detail: "Expected available in 885 seconds.",
      }),
    ).toBe(60);
  });

  it("reads Retry-After response header", () => {
    expect(readRetryAfterFromHeader({ get: () => "120" })).toBe(120);
  });
});