import { accessTokenStale, qs, unwrapList } from "../api/client";

describe("qs", () => {
  it("builds query string", () => {
    expect(qs({ audience: "men", empty: "" })).toBe("?audience=men");
    expect(qs({})).toBe("");
  });
});

describe("unwrapList", () => {
  it("unwraps paginated body", () => {
    expect(unwrapList({ results: [{ id: 1 }] })).toEqual([{ id: 1 }]);
  });
  it("returns array as-is", () => {
    expect(unwrapList([{ id: 2 }])).toEqual([{ id: 2 }]);
  });
});

describe("accessTokenStale", () => {
  function jwt(expSec: number): string {
    const header = btoa(JSON.stringify({ alg: "none", typ: "JWT" }));
    const payload = btoa(JSON.stringify({ exp: expSec }));
    return `${header}.${payload}.sig`;
  }

  it("marks expired tokens stale", () => {
    const past = Math.floor(Date.now() / 1000) - 60;
    expect(accessTokenStale(jwt(past))).toBe(true);
  });

  it("keeps fresh tokens", () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    expect(accessTokenStale(jwt(future))).toBe(false);
  });
});