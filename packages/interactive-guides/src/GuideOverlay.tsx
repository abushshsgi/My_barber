import type { ReactNode } from "react";
import { GuideStepCard } from "./GuideStepCard";
import { GuideProgress } from "./GuideProgress";
import { Spotlight } from "./Spotlight";
import type { GuideDetail } from "./types";
import { queryGuideTarget, scrollTargetIntoView } from "./targets";
import { useEffect, useMemo, useState } from "react";

type Props = {
  guide: GuideDetail | null;
  open: boolean;
  stepIndex: number;
  onStepChange: (index: number) => void;
  onClose: (reason: "skip" | "complete" | "dismiss") => void;
  reducedMotion?: boolean;
};

export function GuideOverlay({ guide, open, stepIndex, onStepChange, onClose, reducedMotion }: Props) {
  const step = guide?.steps[stepIndex];
  const target = useMemo(() => (step ? queryGuideTarget(step.target_id) : null), [step?.target_id, stepIndex, open]);

  useEffect(() => {
    if (!open || !step) return;
    if (step.route_path) return;
    if (step.target_id) scrollTargetIntoView(target);
  }, [open, step, target, stepIndex]);

  if (!open || !guide || !step) return null;

  const total = guide.steps.length;
  const useSpotlight = step.step_kind === "spotlight" || step.step_kind === "tooltip";

  const next = () => {
    if (stepIndex >= total - 1) {
      onClose("complete");
      return;
    }
    const upcoming = guide.steps[stepIndex + 1];
    if (upcoming?.route_path) {
      onClose("dismiss");
      return;
    }
    onStepChange(stepIndex + 1);
  };

  let card: ReactNode = (
    <GuideStepCard
      step={step}
      stepIndex={stepIndex}
      total={total}
      onPrimary={next}
      onSecondary={() => onClose("skip")}
      onClose={() => onClose("dismiss")}
    />
  );

  if (step.step_kind === "welcome" || step.step_kind === "completion") {
    card = (
      <motionWrap reducedMotion={reducedMotion} className="ig-welcome-wrap">
        {card}
      </motionWrap>
    );
  }

  return (
    <div className="ig-root" role="dialog" aria-modal="false" aria-label={guide.title}>
      <Spotlight target={target} active={useSpotlight && !reducedMotion} />
      <motionWrap reducedMotion={reducedMotion} className="ig-panel">
        <GuideProgress current={stepIndex} total={total} />
        {card}
      </motionWrap>
    </div>
  );
}

function motionWrap({
  children,
  className,
  reducedMotion,
}: {
  children: ReactNode;
  className?: string;
  reducedMotion?: boolean;
}) {
  return (
    <div className={[className, reducedMotion ? "ig-reduced" : "ig-animate"].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}