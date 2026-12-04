import { resolveFetchBase } from "@/lib/api/base-url";

const RSS_HEADERS = {
  "content-type": "application/rss+xml; charset=utf-8",
  "cache-control": "public, max-age=1800",
} as const;

export async function maybeServeBlogRss(request: Request): Promise<Response | null> {
  if (request.method !== "GET") return null;
  const { pathname, searchParams } = new URL(request.url);
  if (pathname !== "/blog/feed.xml") return null;
  const locale = (searchParams.get("locale") || "uz").trim();
  try {
    const res = await fetch(
      `${resolveFetchBase("")}/api/v1/content/feed.xml?locale=${encodeURIComponent(locale)}`,
      {
        headers: { Accept: "application/rss+xml" },
      },
    );
    if (!res.ok) return new Response("Feed unavailable", { status: 503, headers: RSS_HEADERS });
    const body = await res.text();
    return new Response(body, { status: 200, headers: RSS_HEADERS });
  } catch {
    return new Response("Feed unavailable", { status: 503, headers: RSS_HEADERS });
  }
}
