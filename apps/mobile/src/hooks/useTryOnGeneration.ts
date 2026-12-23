import { useCallback, useRef, useState } from "react";
import {
  generateAiStyleTryOn,
  postAiStyleTryOnJobAction,
  resumeAiStyleTryOnJob,
  type AiStyleTryOnJobResponse,
  type AiStyleTryOnResponse,
} from "../api/ai";
import {
  forgetTryOnJob,
  listStoredTryOnJobs,
  rememberTryOnJob,
} from "../lib/morf-tryon-job-session";

function tryOnCacheKey(styleId: string): string {
  return styleId;
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && err.name === "AbortError")
  );
}

export function useTryOnGeneration(opts?: { photo: string | null }) {
  const photo = opts?.photo ?? null;
  const [job, setJob] = useState<AiStyleTryOnJobResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const activeKeyRef = useRef<string | null>(null);

  const clearActive = useCallback(() => {
    abortRef.current = null;
    activeKeyRef.current = null;
    setJob(null);
    setLoading(false);
  }, []);

  const runTryOn = useCallback(
    async (
      image: string,
      styleId: string,
    ): Promise<AiStyleTryOnResponse> => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      const cacheKey = tryOnCacheKey(styleId);
      activeKeyRef.current = cacheKey;
      setLoading(true);
      setJob(null);
      try {
        const out = await generateAiStyleTryOn(image, styleId, {
          signal: ac.signal,
          onJobStarted: (jobId) => {
            void rememberTryOnJob({
              jobId,
              cacheKey,
              styleId,
              startedAt: new Date().toISOString(),
            });
          },
          onUpdate: (j) => {
            if (activeKeyRef.current === cacheKey) setJob(j);
          },
        });
        await forgetTryOnJob(cacheKey);
        if (activeKeyRef.current === cacheKey) setJob(null);
        return out;
      } catch (err) {
        if (isAbortError(err)) {
          await forgetTryOnJob(cacheKey);
          if (activeKeyRef.current === cacheKey) setJob(null);
        }
        throw err;
      } finally {
        if (activeKeyRef.current === cacheKey) setLoading(false);
      }
    },
    [],
  );

  const cancelTryOn = useCallback(async () => {
    const cacheKey = activeKeyRef.current;
    abortRef.current?.abort();
    if (job?.job_id) {
      try {
        await postAiStyleTryOnJobAction(job.job_id, "cancel");
      } catch {
        /* ignore */
      }
    }
    if (cacheKey) await forgetTryOnJob(cacheKey);
    clearActive();
  }, [job?.job_id, clearActive]);

  const retryTryOn = useCallback(
    async (image: string) => {
      if (!job?.job_id) return;
      const styleId = job.style_id || activeKeyRef.current || "";
      const cacheKey = tryOnCacheKey(styleId);
      activeKeyRef.current = cacheKey;
      setLoading(true);
      setJob(null);
      try {
        const retried = await postAiStyleTryOnJobAction(job.job_id, "retry");
        setJob(retried);
        const ac = new AbortController();
        abortRef.current = ac;
        const out = await resumeAiStyleTryOnJob(retried.job_id, {
          signal: ac.signal,
          onUpdate: (j) => setJob(j),
        });
        await forgetTryOnJob(cacheKey);
        setJob(null);
        return out;
      } finally {
        setLoading(false);
      }
    },
    [job],
  );

  const resumePending = useCallback(async (): Promise<AiStyleTryOnResponse | null> => {
    if (!photo) return null;
    for (const stored of await listStoredTryOnJobs()) {
      activeKeyRef.current = stored.cacheKey;
      setLoading(true);
      try {
        const ac = new AbortController();
        abortRef.current = ac;
        const out = await resumeAiStyleTryOnJob(stored.jobId, {
          signal: ac.signal,
          onUpdate: (j) => setJob(j),
        });
        await forgetTryOnJob(stored.cacheKey);
        setJob(null);
        return out;
      } catch {
        await forgetTryOnJob(stored.cacheKey);
      } finally {
        setLoading(false);
      }
    }
    return null;
  }, [photo]);

  return {
    job,
    loading,
    runTryOn,
    cancelTryOn,
    retryTryOn,
    resumePending,
    clearActive,
  };
}