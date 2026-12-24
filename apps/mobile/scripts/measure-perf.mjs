#!/usr/bin/env node
/** Lightweight timings for CI/local — no invented mobile startup numbers. */
import { performance } from "node:perf_hooks";

function bench(name, fn, iterations = 50_000) {
  const t0 = performance.now();
  for (let i = 0; i < iterations; i += 1) fn();
  const ms = performance.now() - t0;
  console.log(`${name}: ${ms.toFixed(2)} ms (${iterations} iter, ${(ms / iterations).toFixed(4)} ms/op)`);
}

function qs(params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

function accessTokenStale(token) {
  const part = token.split(".")[1];
  if (!part) return false;
  try {
    const padded = part.replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded + "=".repeat((4 - (padded.length % 4)) % 4);
    const json = JSON.parse(Buffer.from(pad, "base64").toString("utf8"));
    if (typeof json.exp !== "number") return false;
    return json.exp * 1000 <= Date.now() + 20_000;
  } catch {
    return false;
  }
}

const header = Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url");
const payload = Buffer.from(
  JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }),
).toString("base64url");
const jwt = `${header}.${payload}.sig`;

bench("qs() catalog query", () => qs({ audience: "men" }));
bench("accessTokenStale() fresh JWT", () => accessTokenStale(jwt));

const largePayload = "x".repeat(2_500_000);
console.log(`simulated full-size selfie base64 chars: ${largePayload.length}`);
console.log(
  "post-resize target max edge: 1536px (native manipulate / web canvas) — see image-resize.test.ts",
);