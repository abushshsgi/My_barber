import type { GuideStep } from "./types";
import { AnimatedIllustration } from "./AnimatedIllustration";

type Props = {
  step: GuideStep;
  stepIndex: number;
  total: number;
  onPrimary: () => void;
  onSecondary?: () => void;
  onClose: () => void;
};

export function GuideStepCard({ step, stepIndex, total, onPrimary, onSecondary, onClose }: Props) {
  const secondaryLabel = step.secondary_cta || "Skip";
  const primaryLabel = step.primary_cta || "Next";
  return (
    <article className="ig-step-card" aria-labelledby="ig-step-title">
      <header className="ig-step-card-header">
        <span className="ig-step-counter">
          {stepIndex + 1} / {total}
        </span>
        <button type="button" className="ig-icon-btn" onClick={onClose} aria-label="Close guide">
          ×
        </button>
      </header>
      <AnimatedIllustration
        name={(step.meta?.illustration as string) || (step.meta?.icon as string)}
      />
      {step.title ? (
        <h2 id="ig-step-title" className="ig-step-title">
          {step.title}
        </h2>
      ) : null}
      {step.body ? <p className="ig-step-body">{step.body}</p> : null}
      <footer className="ig-step-actions">
        {step.allow_skip ? (
          <button type="button" className="ig-btn ig-btn-ghost" onClick={onSecondary ?? onClose}>
            {secondaryLabel}
          </button>
        ) : null}
        <button type="button" className="ig-btn ig-btn-primary" onClick={onPrimary}>
          {primaryLabel}
        </button>
      </footer>
    </article>
  );
}