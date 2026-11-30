import { useEffect, useState } from "react";

type Rect = { top: number; left: number; width: number; height: number };

type Props = {
  target: HTMLElement | null;
  padding?: number;
  active: boolean;
};

export function Spotlight({ target, padding = 8, active }: Props) {
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    if (!active || !target) {
      setRect(null);
      return;
    }
    const update = () => {
      const r = target.getBoundingClientRect();
      setRect({
        top: r.top - padding + window.scrollY,
        left: r.left - padding + window.scrollX,
        width: r.width + padding * 2,
        height: r.height + padding * 2,
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(target);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [active, target, padding]);

  if (!active || !rect) return <div className="ig-overlay ig-overlay-dim" aria-hidden />;

  return (
    <div className="ig-overlay" aria-hidden>
      <svg className="ig-spotlight-svg">
        <defs>
          <mask id="ig-spot-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            <rect
              x={rect.left}
              y={rect.top}
              width={rect.width}
              height={rect.height}
              rx="12"
              fill="black"
            />
          </mask>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" className="ig-spotlight-dim" mask="url(#ig-spot-mask)" />
      </svg>
    </div>
  );
}