import { useGuideEngine } from "./GuideProvider";

type Props = { stableId: string; label?: string };

export function ContextualHelpButton({ stableId, label = "?" }: Props) {
  const { startGuide } = useGuideEngine();
  return (
    <button
      type="button"
      className="ig-help-fab"
      onClick={() => void startGuide(stableId)}
      aria-label="Contextual help"
    >
      {label}
    </button>
  );
}