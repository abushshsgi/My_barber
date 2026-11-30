import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { apiJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useI18nLocale } from "@/i18n/locale-context";

type GuideStep = {
  stable_step_id: string;
  step_kind: string;
  target_id?: string;
  title?: string;
  body?: string;
  allow_skip?: boolean;
};

type GuideDetail = {
  stable_id: string;
  title: string;
  steps: GuideStep[];
};

export function ProductGuideTourHost() {
  const locale = useI18nLocale();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [active, setActive] = useState<GuideDetail | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const guides = useQuery({
    queryKey: ["product-guides", locale, pathname],
    queryFn: () =>
      apiJson<{ guides: { stable_id: string; title: string }[] }>(
        `/api/v1/product-guides/?audience=user&locale=${locale}&route=${encodeURIComponent(pathname)}`,
      ),
    staleTime: 60_000,
  });

  useEffect(() => {
    const first = guides.data?.guides?.[0];
    if (!first) {
      setActive(null);
      return;
    }
    let cancelled = false;
    void apiJson<GuideDetail>(`/api/v1/product-guides/${first.stable_id}/?locale=${locale}`).then(
      (detail) => {
        if (!cancelled) {
          setActive(detail);
          setStepIndex(0);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [guides.data, locale]);

  if (!active?.steps?.length) return null;
  const step = active.steps[stepIndex];
  if (!step) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 z-[90] mx-auto max-w-md rounded-2xl border border-border bg-card p-4 shadow-xl md:left-auto md:right-6"
      role="dialog"
      aria-label={active.title}
    >
      <p className="font-heading text-sm font-semibold">{step.title || active.title}</p>
      <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
      {step.target_id ? (
        <p className="mt-1 text-xs text-muted-foreground">Target: #{step.target_id}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={() => setActive(null)}>
          O&apos;tkazish
        </Button>
        {stepIndex < active.steps.length - 1 ? (
          <Button size="sm" onClick={() => setStepIndex((i) => i + 1)}>
            Keyingi
          </Button>
        ) : (
          <Button size="sm" onClick={() => setActive(null)}>
            Tugatish
          </Button>
        )}
      </div>
    </div>
  );
}