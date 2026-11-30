const STORAGE_KEY = "mysaloon.morfAi.tryOnJob.v1";

export type StoredTryOnJob = {
  jobId: string;
  cacheKey: string;
  styleId: string;
  startedAt: string;
};

type StoredPayload = {
  jobs: StoredTryOnJob[];
};

function readPayload(): StoredPayload {
  if (typeof sessionStorage === "undefined") return { jobs: [] };
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { jobs: [] };
    const parsed = JSON.parse(raw) as StoredPayload;
    return parsed?.jobs?.length ? parsed : { jobs: [] };
  } catch {
    return { jobs: [] };
  }
}

function writePayload(payload: StoredPayload) {
  if (typeof sessionStorage === "undefined") return;
  try {
    if (!payload.jobs.length) sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* quota */
  }
}

export function rememberTryOnJob(entry: StoredTryOnJob) {
  const jobs = readPayload().jobs.filter((j) => j.cacheKey !== entry.cacheKey);
  writePayload({ jobs: [entry, ...jobs].slice(0, 4) });
}

export function forgetTryOnJob(cacheKey: string) {
  writePayload({ jobs: readPayload().jobs.filter((j) => j.cacheKey !== cacheKey) });
}

export function listStoredTryOnJobs(): StoredTryOnJob[] {
  return readPayload().jobs;
}
