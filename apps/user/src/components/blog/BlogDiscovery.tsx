import { Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { analyticsSessionId } from "@/lib/analytics";
import { fetchEditorialArticles, subscribeNewsletter, type ArticleListPage } from "@/lib/blog-api";
import { guideCategories, rankGuides, type GuideCard } from "@/lib/guide-discovery";
import { editorialCategoryLabel } from "@/lib/editorial-categories";
import type { EditorialSurface } from "@/lib/editorial-paths";
import { trackEvent } from "@/lib/analytics";
import type { SeoLocale } from "@/seo/constants";

const BLOG_COPY: Record<
  SeoLocale,
  {
    title: string;
    lead: string;
    search: string;
    all: string;
    featured: string;
    read: string;
    empty: string;
    none: string;
    error: string;
    minutes: string;
    feature: string;
    newsletter: string;
    email: string;
    subscribe: string;
    subscribed: string;
    page: string;
    next: string;
    prev: string;
  }
> = {
  uz: {
    title: "Blog",
    lead: "Tahririyat, mahsulot yangiliklari, parvarish va AI haqida professional materiallar.",
    search: "Maqola qidirish",
    all: "Barchasi",
    featured: "Tanlangan",
    read: "O'qish",
    empty: "Nashr etilgan maqolalar shu yerda chiqadi.",
    none: "Bu so'rov bo'yicha maqola topilmadi.",
    error: "Maqolalar hozir yuklanmadi.",
    minutes: "daqiqa",
    feature: "Shu mavzudagi xizmat",
    newsletter: "Haftalik tahririyat xabarnomasi",
    email: "Email",
    subscribe: "Obuna",
    subscribed: "Qabul qilindi — rahmat.",
    page: "Sahifa",
    next: "Keyingi",
    prev: "Oldingi",
  },
  ru: {
    title: "Блог",
    lead: "Редакционные материалы о продукте, уходе и AI.",
    search: "Поиск",
    all: "Все",
    featured: "Главное",
    read: "Читать",
    empty: "Опубликованные статьи появятся здесь.",
    none: "Ничего не найдено.",
    error: "Не удалось загрузить статьи.",
    minutes: "мин",
    feature: "Сервис по теме",
    newsletter: "Редакционная рассылка",
    email: "Email",
    subscribe: "Подписаться",
    subscribed: "Спасибо за подписку.",
    page: "Страница",
    next: "Далее",
    prev: "Назад",
  },
  en: {
    title: "Blog",
    lead: "Editorial stories on product updates, hair care, and AI.",
    search: "Search articles",
    all: "All",
    featured: "Featured",
    read: "Read",
    empty: "Published articles will appear here.",
    none: "No articles match.",
    error: "Could not load articles.",
    minutes: "min",
    feature: "Related feature",
    newsletter: "Editorial newsletter",
    email: "Email",
    subscribe: "Subscribe",
    subscribed: "Thanks — you're subscribed.",
    page: "Page",
    next: "Next",
    prev: "Previous",
  },
};

const GUIDES_COPY: Record<SeoLocale, { title: string; lead: string }> = {
  uz: {
    title: "Qo'llanmalar",
    lead: "Soch turmagi, parvarish va MySaloon xizmatlari haqida qisqa maqolalar.",
  },
  ru: {
    title: "Руководства",
    lead: "Короткие материалы о стрижках, уходе и сервисах MySaloon.",
  },
  en: {
    title: "Guides",
    lead: "Short articles on haircuts, care, and MySaloon.",
  },
};

function articleLinkTo(surface: EditorialSurface, locale: SeoLocale, slug: string) {
  if (surface === "blog") {
    return locale === "uz"
      ? { to: "/blog/$slug" as const, params: { slug } }
      : { to: "/$locale/blog/$slug" as const, params: { locale, slug } };
  }
  return locale === "uz"
    ? { to: "/guides/$slug" as const, params: { slug } }
    : { to: "/$locale/guides/$slug" as const, params: { locale, slug } };
}

function categoryLinkTo(surface: EditorialSurface, locale: SeoLocale, category: string) {
  if (surface === "blog") {
    return locale === "uz"
      ? { to: "/blog/category/$category" as const, params: { category } }
      : { to: "/$locale/blog/category/$category" as const, params: { locale, category } };
  }
  return null;
}

function featureHref(category: string): string | null {
  if (category === "styles") return "/explore";
  if (category === "hair-advisor") return "/ai-style/care/ingredient";
  if (category === "morf-ai") return "/ai-style";
  return null;
}

function normalizeList(data: ArticleListPage | GuideCard[] | undefined): GuideCard[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.results;
}

export function BlogDiscovery({
  locale,
  surface = "blog",
  initialCategory = "",
}: {
  locale: SeoLocale;
  surface?: EditorialSurface;
  initialCategory?: string;
}) {
  const blogCopy = BLOG_COPY[locale];
  const guidesOverlay = surface === "guides" ? GUIDES_COPY[locale] : null;
  const copy = { ...blogCopy, ...guidesOverlay };
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const usePagination = surface === "blog";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["editorial", locale, surface, page, category, debounced, usePagination],
    queryFn: () =>
      usePagination
        ? fetchEditorialArticles({
            locale,
            page,
            pageSize,
            category: category || undefined,
            q: debounced.trim().length >= 2 ? debounced.trim() : undefined,
          })
        : fetchEditorialArticles({ locale }),
    staleTime: 60_000,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [category, debounced]);

  useEffect(() => {
    trackEvent(
      "organic_landing_view",
      { surface: surface === "blog" ? "blog_index" : "guides_index", locale },
      { dedupeKey: `${surface}-${locale}` },
    );
  }, [locale, surface]);

  const rows = normalizeList(data);
  const categories = useMemo(() => guideCategories(rows), [rows]);
  const ranked = useMemo(() => {
    if (usePagination) return rows;
    return rankGuides(rows, debounced, category);
  }, [rows, debounced, category, usePagination]);

  const featured =
    !usePagination && !debounced && !category
      ? ranked.find((r) => (r as GuideCard & { is_featured?: boolean }).is_featured) || ranked[0]
      : ranked.find((r) => (r as GuideCard & { is_featured?: boolean }).is_featured);
  const list =
    featured && ranked.includes(featured) ? ranked.filter((r) => r.slug !== featured.slug) : ranked;
  const pageMeta = data && !Array.isArray(data) ? data : null;

  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const subscribeMut = useMutation({
    mutationFn: () =>
      subscribeNewsletter({
        email,
        locale,
        visitorKey: analyticsSessionId(),
        sourcePath: surface === "blog" ? "/blog" : "/guides",
      }),
    onSuccess: () => setSubscribed(true),
  });

  return (
    <div className="w-full pb-16 pt-2">
      <PageHeader title={copy.title} showBack sticky backFallback="/" />
      <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
        {copy.lead}
      </p>

      <FeaturedHero featured={featured} locale={locale} surface={surface} copy={copy} />

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="blog-search">
          {copy.search}
        </label>
        <input
          id="blog-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={copy.search}
          className="h-11 w-full rounded-full border border-border bg-background px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground/30 sm:max-w-sm"
        />
        {categories.length > 0 ? (
          <div className="flex flex-wrap gap-2" role="tablist">
            <CategoryPill active={!category} label={copy.all} onClick={() => setCategory("")} />
            {categories.map((item) => {
              const catLink = categoryLinkTo(surface, locale, item);
              const label = editorialCategoryLabel(locale, item);
              if (catLink && surface === "blog") {
                return (
                  <Link
                    key={item}
                    {...catLink}
                    className={`h-9 rounded-full px-3 text-sm leading-9 ${category === item ? "bg-foreground text-background" : "text-muted-foreground"}`}
                  >
                    {label}
                  </Link>
                );
              }
              return (
                <CategoryPill
                  key={item}
                  active={category === item}
                  label={label}
                  onClick={() => setCategory(item)}
                />
              );
            })}
          </div>
        ) : null}
      </div>

      {featureHref(category) ? (
        <a
          href={featureHref(category) || "/explore"}
          className="mt-3 inline-block text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          {copy.feature}
        </a>
      ) : null}

      {isLoading ? (
        <div className="mt-8 h-40 max-w-3xl animate-pulse rounded-2xl bg-surface" />
      ) : isError ? (
        <p className="mt-8 text-sm text-muted-foreground">{copy.error}</p>
      ) : !ranked.length ? (
        <p className="mt-8 text-sm text-muted-foreground">{copy.empty}</p>
      ) : (
        <ul className="mt-10 grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
          {(usePagination ? ranked : list).map((article) => (
            <li key={article.slug}>
              <ArticleCard article={article} locale={locale} surface={surface} copy={copy} />
            </li>
          ))}
        </ul>
      )}

      {pageMeta && pageMeta.has_next ? (
        <div className="mt-10 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-10 rounded-full border border-border px-4 text-sm disabled:opacity-40"
          >
            {copy.prev}
          </button>
          <span className="text-sm text-muted-foreground">
            {copy.page} {pageMeta.page}
          </span>
          <button
            type="button"
            disabled={!pageMeta.has_next}
            onClick={() => setPage((p) => p + 1)}
            className="h-10 rounded-full border border-border px-4 text-sm disabled:opacity-40"
          >
            {copy.next}
          </button>
        </div>
      ) : null}

      {surface === "blog" ? (
        <section className="mt-16 max-w-xl rounded-2xl border border-border bg-surface px-5 py-6">
          <h2 className="font-display text-xl font-semibold">{copy.newsletter}</h2>
          {subscribed ? (
            <p className="mt-3 text-sm text-muted-foreground">{copy.subscribed}</p>
          ) : (
            <form
              className="mt-4 flex flex-col gap-3 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                subscribeMut.mutate();
              }}
            >
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={copy.email}
                className="h-11 flex-1 rounded-full border border-border bg-background px-4 text-sm"
              />
              <button
                type="submit"
                disabled={subscribeMut.isPending}
                className="h-11 rounded-full bg-foreground px-5 text-sm font-semibold text-background"
              >
                {copy.subscribe}
              </button>
            </form>
          )}
        </section>
      ) : null}
    </div>
  );
}

function CategoryPill({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`h-9 rounded-full px-3 text-sm ${active ? "bg-foreground text-background" : "text-muted-foreground"}`}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function FeaturedHero({
  featured,
  locale,
  surface,
  copy,
}: {
  featured: GuideCard | undefined;
  locale: SeoLocale;
  surface: EditorialSurface;
  copy: { featured: string; minutes: string; read: string };
}) {
  if (!featured) return null;
  const link = articleLinkTo(surface, locale, featured.slug);
  return (
    <Link
      {...link}
      className="mt-8 grid gap-6 overflow-hidden rounded-3xl border border-border md:grid-cols-2"
    >
      {featured.cover_image_url ? (
        <img
          src={featured.cover_image_url}
          alt={featured.cover_alt || featured.title}
          className="aspect-[16/10] w-full object-cover md:aspect-auto md:min-h-[280px]"
        />
      ) : (
        <div className="min-h-[200px] bg-surface" />
      )}
      <div className="flex flex-col justify-center px-5 py-6 md:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {copy.featured}
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {featured.title}
        </h2>
        {featured.excerpt ? (
          <p className="mt-3 text-base leading-7 text-muted-foreground line-clamp-4">
            {featured.excerpt}
          </p>
        ) : null}
        <p className="mt-4 text-sm text-muted-foreground">
          {featured.reading_minutes ? `${featured.reading_minutes} ${copy.minutes}` : copy.read}
        </p>
      </div>
    </Link>
  );
}

function ArticleCard({
  article,
  locale,
  surface,
  copy,
}: {
  article: GuideCard;
  locale: SeoLocale;
  surface: EditorialSurface;
  copy: { minutes: string };
}) {
  const link = articleLinkTo(surface, locale, article.slug);
  return (
    <Link {...link} className="group block">
      {article.cover_image_url ? (
        <img
          src={article.cover_image_url}
          alt={article.cover_alt || article.title}
          loading="lazy"
          className="aspect-[4/3] w-full rounded-2xl object-cover transition group-hover:opacity-95"
        />
      ) : null}
      {article.category ? (
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {editorialCategoryLabel(locale, article.category)}
        </p>
      ) : null}
      <h2 className="mt-1 font-display text-xl font-semibold tracking-tight group-hover:underline">
        {article.title}
      </h2>
      {article.excerpt ? (
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
          {article.excerpt}
        </p>
      ) : null}
      {article.reading_minutes ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {article.reading_minutes} {copy.minutes}
        </p>
      ) : null}
    </Link>
  );
}
