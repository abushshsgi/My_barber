export const GUIDE_TARGET_ATTR = "data-guide-target";

export function queryGuideTarget(targetId: string): HTMLElement | null {
  if (!targetId || typeof document === "undefined") return null;
  return document.querySelector(`[${GUIDE_TARGET_ATTR}="${CSS.escape(targetId)}"]`) as HTMLElement | null;
}

export function scrollTargetIntoView(el: HTMLElement | null) {
  if (!el) return;
  try {
    el.scrollIntoView({ block: "center", behavior: "auto" });
  } catch {
    el.scrollIntoView();
  }
}

export function guideTargetProps(targetId: string): Record<string, string> {
  return { [GUIDE_TARGET_ATTR]: targetId };
}