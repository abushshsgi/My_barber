type Props = { current: number; total: number; label?: string };

export function GuideProgress({ current, total, label }: Props) {
  if (total <= 0) return null;
  const pct = Math.min(100, Math.round(((current + 1) / total) * 100));
  return (
    <div className="ig-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      {label ? <p className="ig-progress-label">{label}</p> : null}
      <div className="ig-progress-track">
        <div className="ig-progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}