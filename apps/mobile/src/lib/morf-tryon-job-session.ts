import AsyncStorage from "@react-native-async-storage/async-storage";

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

async function readPayload(): Promise<StoredPayload> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return { jobs: [] };
    const parsed = JSON.parse(raw) as StoredPayload;
    return parsed?.jobs?.length ? parsed : { jobs: [] };
  } catch {
    return { jobs: [] };
  }
}

async function writePayload(payload: StoredPayload): Promise<void> {
  try {
    if (!payload.jobs.length) await AsyncStorage.removeItem(STORAGE_KEY);
    else await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* quota */
  }
}

export async function rememberTryOnJob(entry: StoredTryOnJob): Promise<void> {
  const jobs = (await readPayload()).jobs.filter((j) => j.cacheKey !== entry.cacheKey);
  await writePayload({ jobs: [entry, ...jobs].slice(0, 4) });
}

export async function forgetTryOnJob(cacheKey: string): Promise<void> {
  await writePayload({ jobs: (await readPayload()).jobs.filter((j) => j.cacheKey !== cacheKey) });
}

export async function listStoredTryOnJobs(): Promise<StoredTryOnJob[]> {
  return (await readPayload()).jobs;
}