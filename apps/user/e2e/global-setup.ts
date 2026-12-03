import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, "../../../backend");
const PID_FILE = path.join(BACKEND_DIR, ".playwright_scanner_api.pid");

const PLAYWRIGHT_ISOLATED_API = process.env.PLAYWRIGHT_API_URL ?? "http://127.0.0.1:8003";
const PLAYWRIGHT_DATABASE_URL =
  process.env.PLAYWRIGHT_DATABASE_URL ?? "sqlite:///qa_scanner_e2e.sqlite3";

const isolatedEnv = {
  ...process.env,
  DATABASE_URL: PLAYWRIGHT_DATABASE_URL,
  MYSALOON_QA_ISOLATED: "1",
  REDIS_URL: "",
};

async function apiHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${PLAYWRIGHT_ISOLATED_API.replace(/\/+$/, "")}/health/`, {
      signal: AbortSignal.timeout(4_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export default async function globalSetup() {
  if (process.env.PLAYWRIGHT_SKIP_GLOBAL_SETUP === "1") {
    return;
  }
  execFileSync("python", ["manage.py", "migrate", "--noinput"], {
    cwd: BACKEND_DIR,
    env: isolatedEnv,
    stdio: "inherit",
  });
  execFileSync("python", ["manage.py", "playwright_auth_json"], {
    cwd: BACKEND_DIR,
    env: isolatedEnv,
    stdio: "pipe",
  });

  if (await apiHealthy()) {
    try {
      fs.unlinkSync(PID_FILE);
    } catch {
      /* no pid file */
    }
    return;
  }

  const port = new URL(PLAYWRIGHT_ISOLATED_API).port || "8003";
  const server = spawn("python", ["manage.py", "runserver", `127.0.0.1:${port}`, "--noreload"], {
    cwd: BACKEND_DIR,
    env: isolatedEnv,
    detached: true,
    stdio: "ignore",
  });
  server.unref();
  if (server.pid) {
    fs.writeFileSync(PID_FILE, String(server.pid));
  }

  for (let attempt = 0; attempt < 45; attempt++) {
    if (await apiHealthy()) {
      return;
    }
    await new Promise((r) => setTimeout(r, 1_000));
  }
  throw new Error(`Scanner isolated API did not become healthy at ${PLAYWRIGHT_ISOLATED_API}`);
}
