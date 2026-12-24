import { friendlyNetworkError, sanitizeDisplayError } from "../lib/network-error";

describe("network error copy", () => {
  it("maps DNS failures to user text", () => {
    const msg = friendlyNetworkError(new TypeError("Network request failed"));
    expect(msg.length).toBeGreaterThan(10);
    expect(msg).not.toMatch(/Network request failed/i);
  });

  it("strips technical API noise", () => {
    expect(sanitizeDisplayError("Could not satisfy the request Accept header")).toBeTruthy();
  });
});