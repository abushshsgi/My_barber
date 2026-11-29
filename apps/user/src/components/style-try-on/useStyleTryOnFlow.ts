import { useEffect, useRef, useState } from "react";
import type { CameraCapturePayload } from "@/components/ai-style/AiStyleCamera";
import { trackEvent } from "@/lib/analytics";
import {
  generateAiStyleTryOn,
  persistAiStyleHistory,
  postAiStyleTryOnJobAction,
  type AiStyleTryOnJobResponse,
} from "@/lib/api";
import type { ExplorePersonaId } from "@/lib/explore-personas";
import { isMorphPlanLimitError } from "@/lib/morph-plan-limit";
import { refreshMorphAiGenerationsCache, saveMorphAiGeneration } from "@/lib/morf-ai-gallery";
import { markMorphAiOnboarded } from "@/lib/morf-ai-session";
import { prepareSelfieDataUrl, readFileAsDataUrl, validateSelfieFile } from "@/lib/selfie-image";
import { yieldToPaint } from "@/lib/yield-to-paint";
import { useActionAuth } from "@/hooks/use-action-auth";

type UseStyleTryOnFlowOptions = {
  styleId: string;
  styleTitle?: string;
  personaId?: ExplorePersonaId | null;
  beforeTryOn?: (source: "auto" | "manual") => Promise<boolean>;
  onPlanLimit?: () => void;
  onTryOnSuccess?: () => void;
};

/** Strict Mode remount da juft API so'rovini oldini olish. */
const styleTryOnInFlight = new Map<string, Promise<string>>();

function styleTryOnFlightKey(
  styleId: string,
  personaId: string | null | undefined,
  photo: string,
): string {
  return `${styleId}:${personaId ?? ""}:${photo.length}:${photo.slice(32, 64)}:${photo.slice(-48)}`;
}

function persistExploreTryOnResult(opts: {
  styleId: string;
  styleTitle: string;
  previewImage: string;
  beforeImage: string;
  personaId?: ExplorePersonaId | null;
}) {
  // Server try-on tugaganda MorphAiGenerationEntry yozadi — remote POST = duplicate.
  try {
    saveMorphAiGeneration({
      styleId: opts.styleId,
      title: opts.styleTitle,
      previewImage: opts.previewImage,
      personaId: opts.personaId ?? undefined,
      syncRemote: false,
    });
  } catch {
    /* gallery cache */
  }
  markMorphAiOnboarded();
  void persistAiStyleHistory({
    image: opts.beforeImage,
    source: "ai_analysis",
  });
  // Local cache ni DB dagi yagona yozuv bilan sinxronlash.
  window.setTimeout(() => {
    void refreshMorphAiGenerationsCache();
  }, 1200);
}

export function useStyleTryOnFlow({
  styleId,
  styleTitle,
  personaId,
  beforeTryOn,
  onPlanLimit,
  onTryOnSuccess,
}: UseStyleTryOnFlowOptions) {
  const allowAction = useActionAuth();
  const [photo, setPhoto] = useState<string | null>(null);
  const [preparingPreview, setPreparingPreview] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [tryOnJob, setTryOnJob] = useState<AiStyleTryOnJobResponse | null>(null);
  const [tryOnPreview, setTryOnPreview] = useState<string | null>(null);
  const inputSourceRef = useRef<"camera" | "gallery">("gallery");
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const autoTriggeredRef = useRef(false);
  const titleRef = useRef(styleTitle ?? styleId);
  titleRef.current = styleTitle ?? styleId;

  useEffect(() => {
    autoTriggeredRef.current = false;
  }, [styleId]);

  const runTryOn = async (dataUrl: string, source: "auto" | "manual" = "manual") => {
    if (!allowAction()) return;
    const flightKey = styleTryOnFlightKey(styleId, personaId, dataUrl);
    let run = styleTryOnInFlight.get(flightKey);
    const joinedExisting = Boolean(run);
    if (!run) {
      setGenerating(true);
      setError(null);
      run = (async () => {
        if (beforeTryOn) {
          const ok = await beforeTryOn(source);
          if (!ok) {
            if (source === "auto") autoTriggeredRef.current = true;
            throw new Error("__tryon_gate_blocked__");
          }
        }
        trackEvent("ai_style_selected", { style_id: styleId, source });
        trackEvent("ai_generation_requested", { style_id: styleId, source });
        const data = await generateAiStyleTryOn(
          dataUrl,
          styleId,
          personaId ?? undefined,
          inputSourceRef.current,
          {
            onUpdate: (job) => setTryOnJob(job),
          },
        );
        const preview = data.preview_image;
        if (!preview || preview === dataUrl) {
          throw new Error("Rasm yaratilmadi. Qayta urinib ko'ring.");
        }
        return preview;
      })();
      styleTryOnInFlight.set(flightKey, run);
    } else {
      setGenerating(true);
      setError(null);
    }

    try {
      const preview = await run;
      setTryOnJob(null);
      setTryOnPreview(preview);
      if (!joinedExisting) {
        trackEvent("ai_generation_completed", { style_id: styleId });
        persistExploreTryOnResult({
          styleId,
          styleTitle: titleRef.current,
          previewImage: preview,
          beforeImage: dataUrl,
          personaId,
        });
        onTryOnSuccess?.();
      }
    } catch (e) {
      if (joinedExisting) return;
      if (e instanceof Error && e.message === "__tryon_gate_blocked__") {
        return;
      }
      if (isMorphPlanLimitError(e)) {
        onPlanLimit?.();
        setTryOnPreview(null);
        return;
      }
      trackEvent("ai_generation_failed", { style_id: styleId });
      setError(e instanceof Error ? e.message : "Rasm yaratishda xatolik");
      setTryOnPreview(null);
    } finally {
      if (!joinedExisting) styleTryOnInFlight.delete(flightKey);
      setGenerating(false);
    }
  };

  const applyPhoto = async (dataUrl: string, source: "camera" | "gallery") => {
    setPreparingPreview(dataUrl);
    setPreparing(true);
    setError(null);
    setTryOnPreview(null);
    await yieldToPaint();
    try {
      const prepared = await prepareSelfieDataUrl(dataUrl, { checkQuality: true });
      inputSourceRef.current = source;
      setPhoto(prepared);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rasm yuklanmadi.");
      setPhoto(null);
    } finally {
      setPreparing(false);
      setPreparingPreview(null);
    }
  };

  const startGeneration = () => {
    if (!photo || preparing || generating) return;
    autoTriggeredRef.current = true;
    setTryOnPreview(null);
    setError(null);
    void runTryOn(photo, "manual");
  };

  const onFile = async (file: File | null | undefined) => {
    if (!file) return;
    if (!allowAction()) return;
    try {
      const validationError = validateSelfieFile(file);
      if (validationError) throw new Error(validationError);
      const dataUrl = await readFileAsDataUrl(file);
      await applyPhoto(dataUrl, "gallery");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rasm yuklanmadi.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const onCameraCapture = (payload: CameraCapturePayload) => {
    setCameraOpen(false);
    void applyPhoto(payload.dataUrl, "camera");
  };

  const openFile = () => {
    if (!allowAction()) return;
    fileRef.current?.click();
  };
  const openCamera = () => {
    if (!allowAction()) return;
    setCameraOpen(true);
  };
  const closeCamera = () => setCameraOpen(false);

  const cancelGeneration = async () => {
    if (!tryOnJob?.job_id) return;
    try {
      await postAiStyleTryOnJobAction(tryOnJob.job_id, "cancel");
    } catch {
      /* ignore */
    }
    setGenerating(false);
    setTryOnJob(null);
  };

  const reset = () => {
    autoTriggeredRef.current = false;
    setTryOnJob(null);
    setPhoto(null);
    setTryOnPreview(null);
    setError(null);
    setPreparing(false);
    setPreparingPreview(null);
    setGenerating(false);
    setCameraOpen(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const retryGeneration = () => {
    if (!photo) return;
    autoTriggeredRef.current = true;
    setTryOnPreview(null);
    setError(null);
    void runTryOn(photo, "manual");
  };

  return {
    photo,
    validatingPreview: preparingPreview,
    validating: preparing,
    generating,
    tryOnJob,
    cancelGeneration,
    tryOnPreview,
    setTryOnPreview,
    error,
    cameraOpen,
    fileRef,
    personaId,
    onFile,
    onCameraCapture,
    openFile,
    openCamera,
    closeCamera,
    reset,
    retryGeneration,
    startGeneration,
  };
}
