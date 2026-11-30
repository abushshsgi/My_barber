import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AiStyleCamera } from "@/components/ai-style/AiStyleCamera";
import { AiStyleDesktopLayout } from "@/components/ai-style/AiStyleDesktopLayout";
import { AiStyleSplitLayout } from "@/components/ai-style/AiStyleSplitLayout";
import { AiStylePhotoInput } from "@/components/ai-style/AiStyleUi";
import { MorphLimitUpsell } from "@/components/ai-style/MorphLimitUpsell";
import {
  resolveTryOnPreview,
  type AiAnalysisResult,
  type AiSuggestion,
} from "@/components/ai-style/ai-style-shared";
import { useAiStyleFlow } from "@/components/ai-style/useAiStyleFlow";
import { DesktopPageSplit } from "@/components/desktop/DesktopPageSplit";
import { useActionAuth } from "@/hooks/use-action-auth";
import { useMorphLimitGate } from "@/hooks/use-morph-limit-gate";
import { useExplorePersona } from "@/hooks/use-explore-persona";
import { useHairstyle } from "@/hooks/use-hairstyles";
import { getHairstyleImageUrl } from "@/lib/hairstyles/catalog";
import { isMorphPlanLimitMessage } from "@/lib/morph-plan-limit";
import { presentSelfieError } from "@/lib/selfie-normalize";
import { markMorphAiOnboarded } from "@/lib/morf-ai-session";
import { pruneHeavyMorphLocalCaches } from "@/lib/morf-ai-gallery";
import { primeAiStyleHistoryFromServer } from "@/lib/api/ai";
import {
  hydrateSavedAiStylesFromServer,
  loadSavedAiStyleIds,
  removeSavedAiStyle,
  removeSavedAiStyleLocal,
  saveAiStyle,
  saveAiStyleLocal,
} from "@/lib/saved-ai-styles";
import type { ExplorePersonaId } from "@/lib/explore-personas";
import type { Audience } from "@/lib/mock-data";

type Props = {
  audience: Audience;
  menPersonaId?: ExplorePersonaId | null;
  focusStyleId?: string;
};

function mergeFocusSuggestion(
  result: AiAnalysisResult,
  focusStyleId: string,
  title: string,
  imageUrl: string,
  reason?: string,
): AiAnalysisResult {
  if (result.suggestions.some((s) => s.id === focusStyleId)) {
    return result;
  }
  const focusSuggestion: AiSuggestion = {
    id: focusStyleId,
    title,
    match: 100,
    seed: focusStyleId,
    imageUrl,
    reason,
    barberName: "—",
    salonId: "",
    salonName: "—",
  };
  return {
    ...result,
    suggestions: [focusSuggestion, ...result.suggestions.filter((s) => s.id !== focusStyleId)],
  };
}

export function AiStyleFlow({ audience, menPersonaId: menPersonaIdProp, focusStyleId }: Props) {
  const { t } = useTranslation();
  const allowAction = useActionAuth();
  const limitGate = useMorphLimitGate();
  const { personaId: explorePersonaId } = useExplorePersona();
  const menPersonaId = menPersonaIdProp ?? explorePersonaId;

  const tryOnGate = useCallback(
    (_source: "auto" | "manual") => limitGate.ensureTryOn({ silent: false }),
    [limitGate],
  );
  const onPlanLimit = useCallback(() => void limitGate.openFromApiLimit("tryon"), [limitGate]);

  const flow = useAiStyleFlow({
    menPersonaId,
    focusStyleId,
    audience,
    tryOnGate,
    onPlanLimit,
    onTryOnSuccess: limitGate.invalidateUsage,
  });

  const {
    photo,
    validatingPreview,
    validating,
    analyzing,
    summaryReady,
    done,
    result,
    error,
    cameraOpen,
    fileRef,
    onFile,
    onCameraCapture,
    openFile,
    openCamera,
    closeCamera,
    analyze,
    acceptSummary,
    generateTryOn,
    updateTryOnPreview,
    tryOnJobByKey,
    cancelTryOn,
    retryTryOn,
    reset,
  } = flow;
  const { data: focusHairstyle } = useHairstyle(focusStyleId ?? "", menPersonaId);
  const [saved, setSaved] = useState<string[]>(() => loadSavedAiStyleIds());

  const displayResult = useMemo(() => {
    if (!result || !focusStyleId || !focusHairstyle) return result;
    return mergeFocusSuggestion(
      result,
      focusStyleId,
      focusHairstyle.titleUz,
      getHairstyleImageUrl(focusHairstyle),
      focusHairstyle.descriptionUz,
    );
  }, [result, focusStyleId, focusHairstyle]);

  const startNewLook = useCallback(() => {
    reset();
  }, [reset]);

  const gatedOpenCamera = useCallback(async () => {
    openCamera();
  }, [openCamera]);

  const gatedOpenGallery = useCallback(async () => {
    openFile();
  }, [openFile]);

  const step: 1 | 2 | 3 = !photo ? 1 : done ? 3 : 2;

  useEffect(() => {
    document.documentElement.setAttribute("data-ai-style-flow", "open");
    pruneHeavyMorphLocalCaches();
    primeAiStyleHistoryFromServer();
    void hydrateSavedAiStylesFromServer().then(() => setSaved(loadSavedAiStyleIds()));
    return () => document.documentElement.removeAttribute("data-ai-style-flow");
  }, []);

  useEffect(() => {
    if (done) return;
    const prevHtml = document.documentElement.style.overflow;
    const prevBody = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prevHtml === "hidden" ? "" : prevHtml;
      document.body.style.overflow = prevBody === "hidden" ? "" : prevBody;
    };
  }, [done]);

  const lastErrorToastRef = useRef<string | null>(null);
  useEffect(() => {
    if (!error) {
      lastErrorToastRef.current = null;
      return;
    }
    if (lastErrorToastRef.current === error) return;
    lastErrorToastRef.current = error;
    if (isMorphPlanLimitMessage(error)) {
      void limitGate.openFromApiLimit("tryon");
      return;
    }
    toast.error(presentSelfieError(error, (key, fallback) => t(key, { defaultValue: fallback })));
  }, [error, limitGate, t]);

  useEffect(() => {
    if (done) {
      setSaved(loadSavedAiStyleIds());
      markMorphAiOnboarded();
    }
  }, [done]);

  const toggleSave = useCallback(
    (id: string, meta?: { title: string; previewImage?: string }) => {
      if (!allowAction()) return;
      const previewImage =
        meta?.previewImage ?? resolveTryOnPreview(flow.tryOnByStyle, id, menPersonaId);
      const title = meta?.title;

      if (saved.includes(id)) {
        removeSavedAiStyleLocal(id);
        setSaved((prev) => prev.filter((x) => x !== id));
        toast.message(t("aiStylePage.unsaved"));
        void removeSavedAiStyle(id);
        return;
      }

      if (previewImage && title) {
        saveAiStyleLocal(id);
        void saveAiStyle({
          styleId: id,
          title,
          previewImage,
          savedAt: new Date().toISOString(),
        });
      }
      setSaved((prev) => (prev.includes(id) ? prev : [...prev, id]));
      toast.success(t("aiStylePage.savedToast"));
    },
    [saved, flow.tryOnByStyle, menPersonaId, t, allowAction],
  );

  const layoutProps = {
    audience,
    step,
    photo,
    validatingPreview,
    validating,
    analyzing,
    summaryReady,
    done,
    result: displayResult,
    focusStyleId,
    saved,
    onToggleSave: toggleSave,
    onReset: startNewLook,
    openFile: () => void gatedOpenGallery(),
    openCamera: () => void gatedOpenCamera(),
    onAnalyze: () => void analyze(audience),
    onAcceptSummary: acceptSummary,
    menPersonaId,
    tryOnByStyle: flow.tryOnByStyle,
    tryOnLoadingId: flow.tryOnLoadingId,
    tryOnJobByKey: flow.tryOnJobByKey,
    onCancelTryOn: cancelTryOn,
    onRetryTryOn: retryTryOn,
    onGenerateTryOn: (
      styleId: string,
      nextPersonaId?: Parameters<typeof generateTryOn>[1],
      title?: string,
    ) => void generateTryOn(styleId, nextPersonaId, title),
    onUpdateTryOnPreview: updateTryOnPreview,
  };

  return (
    <>
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
        <DesktopPageSplit
          mobile={<AiStyleSplitLayout {...layoutProps} />}
          desktop={<AiStyleDesktopLayout {...layoutProps} />}
        />
      </div>

      <AiStylePhotoInput fileRef={fileRef} onFile={onFile} />
      <AiStyleCamera open={cameraOpen} onClose={closeCamera} onCapture={onCameraCapture} />
      <MorphLimitUpsell
        open={limitGate.open}
        onOpenChange={limitGate.setOpen}
        kind={limitGate.kind}
        me={limitGate.me}
      />
    </>
  );
}
