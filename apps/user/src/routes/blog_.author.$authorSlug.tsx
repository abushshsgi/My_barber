import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { fetchAuthorProfile } from "@/lib/blog-api";
import { editorialCategoryLabel } from "@/lib/editorial-categories";

export const Route = createFileRoute("/blog_/author/$authorSlug")({
  component: BlogAuthorPage,
});

function BlogAuthorPage() {
  const { authorSlug } = Route.useParams();
  const profile = useQuery({
    queryKey: ["blog-author", "uz", authorSlug],
    queryFn: () => fetchAuthorProfile(authorSlug, "uz"),
  });

  return (
    <div className="w-full pb-16 pt-2">
      <PageHeader title="Blog" showBack sticky backFallback="/blog" />
      {profile.isLoading ? (
        <div className="mt-8 h-24 animate-pulse rounded-2xl bg-surface" />
      ) : profile.isError || !profile.data ? (
        <p className="mt-8 text-sm text-muted-foreground">Muallif topilmadi.</p>
      ) : (
        <>
          <h1 className="mt-6 font-display text-3xl font-semibold">{profile.data.display_name}</h1>
          {profile.data.role ? (
            <p className="mt-1 text-sm text-muted-foreground">{profile.data.role}</p>
          ) : null}
          {profile.data.bio ? (
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              {profile.data.bio}
            </p>
          ) : null}
          <ul className="mt-10 grid gap-8 sm:grid-cols-2">
            {profile.data.articles.map((article) => (
              <li key={article.slug}>
                <Link
                  to="/blog/$slug"
                  params={{ slug: article.slug }}
                  className="block font-display text-lg font-semibold hover:underline"
                >
                  {article.title}
                </Link>
                {article.category ? (
                  <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
                    {editorialCategoryLabel("uz", article.category)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
