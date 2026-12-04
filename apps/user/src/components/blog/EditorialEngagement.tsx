import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { analyticsSessionId } from "@/lib/analytics";
import { resolveFetchBase } from "@/lib/api/base-url";
import type { SeoLocale } from "@/seo/constants";

const COPY: Record<
  SeoLocale,
  { bookmark: string; saved: string; helpful: string; thanks: string; share: string }
> = {
  uz: {
    bookmark: "Saqlash",
    saved: "Saqlandi",
    helpful: "Foydali boʻldimi?",
    thanks: "Rahmat",
    share: "Ulashish",
  },
  ru: {
    bookmark: "Сохранить",
    saved: "Сохранено",
    helpful: "Было полезно?",
    thanks: "Спасибо",
    share: "Поделиться",
  },
  en: {
    bookmark: "Save",
    saved: "Saved",
    helpful: "Was this helpful?",
    thanks: "Thank you",
    share: "Share",
  },
};

async function bookmarkState(slug: string, locale: string, visitorKey: string): Promise<boolean> {
  const res = await fetch(
    `${resolveFetchBase("")}/api/v1/content/articles/${encodeURIComponent(slug)}/bookmark/?locale=${encodeURIComponent(locale)}&visitor_key=${encodeURIComponent(visitorKey)}`,
    { headers: { Accept: "application/json" } },
  );
  if (!res.ok) return false;
  return Boolean((await res.json()).saved);
}

export function EditorialEngagement({
  slug,
  locale,
  shareUrl,
}: {
  slug: string;
  locale: SeoLocale;
  shareUrl: string;
}) {
  const copy = COPY[locale];
  const visitorKey = analyticsSessionId();
  const queryClient = useQueryClient();
  const bookmarkQuery = useQuery({
    queryKey: ["article-bookmark", slug, locale, visitorKey],
    queryFn: () => bookmarkState(slug, locale, visitorKey),
    enabled: visitorKey.length >= 8,
  });
  const [feedbackSent, setFeedbackSent] = useState(false);

  const bookmarkMut = useMutation({
    mutationFn: async (save: boolean) => {
      const base = `${resolveFetchBase("")}/api/v1/content/articles/${encodeURIComponent(slug)}/bookmark/?locale=${encodeURIComponent(locale)}&visitor_key=${encodeURIComponent(visitorKey)}`;
      const res = await fetch(base, {
        method: save ? "POST" : "DELETE",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: save ? JSON.stringify({ locale, visitor_key: visitorKey }) : undefined,
      });
      if (!res.ok) throw new Error("bookmark");
    },
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["article-bookmark", slug, locale] }),
  });

  const feedbackMut = useMutation({
    mutationFn: async (feedback: "helpful" | "not_helpful") => {
      const res = await fetch(
        `${resolveFetchBase("")}/api/v1/content/articles/${encodeURIComponent(slug)}/feedback/`,
        {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({ locale, visitor_key: visitorKey, feedback }),
        },
      );
      if (!res.ok) throw new Error("feedback");
    },
    onSuccess: () => setFeedbackSent(true),
  });

  const saved = bookmarkQuery.data === true;

  const share = async () => {
    const payload = { title: document.title, url: shareUrl };
    if (navigator.share) {
      try {
        await navigator.share(payload);
        return;
      } catch {
        /* fall through */
      }
    }
    if (navigator.clipboard) await navigator.clipboard.writeText(shareUrl);
  };

  return (
    <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!visitorKey || bookmarkMut.isPending}
          onClick={() => bookmarkMut.mutate(!saved)}
          className="h-10 rounded-full border border-border px-4 text-sm font-medium"
        >
          {saved ? copy.saved : copy.bookmark}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="h-10 rounded-full border border-border px-4 text-sm font-medium"
        >
          {copy.share}
        </button>
      </div>
      <div className="text-sm text-muted-foreground">
        {feedbackSent ? (
          copy.thanks
        ) : (
          <>
            <span className="mr-2">{copy.helpful}</span>
            <button
              type="button"
              className="mr-2 underline underline-offset-4"
              onClick={() => feedbackMut.mutate("helpful")}
            >
              ✓
            </button>
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => feedbackMut.mutate("not_helpful")}
            >
              ✗
            </button>
          </>
        )}
      </div>
    </div>
  );
}
