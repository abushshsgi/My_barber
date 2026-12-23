import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  forgetTryOnJob,
  listStoredTryOnJobs,
  rememberTryOnJob,
} from "../lib/morf-tryon-job-session";

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("morf try-on job session", () => {
  it("remembers and lists jobs", async () => {
    await rememberTryOnJob({
      jobId: "job-1",
      cacheKey: "style-a",
      styleId: "style-a",
      startedAt: "2026-01-01T00:00:00.000Z",
    });
    const jobs = await listStoredTryOnJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.jobId).toBe("job-1");
  });

  it("replaces job for same cache key", async () => {
    await rememberTryOnJob({
      jobId: "job-1",
      cacheKey: "style-a",
      styleId: "style-a",
      startedAt: "2026-01-01T00:00:00.000Z",
    });
    await rememberTryOnJob({
      jobId: "job-2",
      cacheKey: "style-a",
      styleId: "style-a",
      startedAt: "2026-01-02T00:00:00.000Z",
    });
    const jobs = await listStoredTryOnJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.jobId).toBe("job-2");
  });

  it("forgets by cache key", async () => {
    await rememberTryOnJob({
      jobId: "job-1",
      cacheKey: "a",
      styleId: "a",
      startedAt: "",
    });
    await forgetTryOnJob("a");
    expect(await listStoredTryOnJobs()).toHaveLength(0);
  });
});