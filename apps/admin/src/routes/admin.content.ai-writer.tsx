import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { ContentAiProviderDiagnostics } from "@/components/content/ContentAiProviderDiagnostics";
import { ContentAiWizard } from "@/components/content/ContentAiWizard";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { pickArticleLocaleId } from "@/features/content-studio/pick-article-id";
import {
  fetchAdminContentArticle,
  fetchAdminContentArticles,
  fetchAdminContentAiJobs,
  postAdminContentArticleCreate,
  type AdminContentAiJob,
} from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/admin/content/ai-writer")({
  component: AiWriterPage,
});

const OPERATIONS: { id: AdminContentAiJob["operation"]; label: string; hint: string }[] = [
  { id: "generate_draft", label: "Qoralama", hint: "Mavzu va ko‘rsatmalar asosida to‘liq qoralama" },
  { id: "generate_outline", label: "Reja", hint: "Sarlavhalar va qisqa mazmun" },
  { id: "rewrite", label: "Qayta yozish", hint: "Tanlangan matnni yaxshilash" },
  { id: "expand", label: "Kengaytirish", hint: "Bo‘limni batafsillashtirish" },
  { id: "summarize", label: "Qisqartirish", hint: "Xulosa va ixtisori" },
  { id: "seo_assist", label: "SEO", hint: "Meta sarlavha va tavsif" },
  { id: "content_brief", label: "Kontent brif", hint: "Kampaniya / maqola rejasi" },
  { id: "ad_copy", label: "Reklama matni", hint: "Ijtimoiy / reklama nusxasi" },
];

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\u0400-\u04ff\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

function AiWriterPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [locale, setLocale] = useState("uz");
  const [tone, setTone] = useState("professional");
  const [audience, setAudience] = useState("mijozlar");
  const [length, setLength] = useState("medium");
  const [instructions, setInstructions] = useState("");
  const [topic, setTopic] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");

  const articles = useQuery({
    queryKey: ["admin", "content", "articles", "ai-writer", debounced],
    queryFn: () => fetchAdminContentArticles({ search: debounced || undefined, page: 1, page_size: 40 }),
  });

  const article = useQuery({
    queryKey: ["admin", "content", "article", selectedArticleId],
    queryFn: () => fetchAdminContentArticle(selectedArticleId!),
    enabled: Boolean(selectedArticleId),
  });

  const jobs = useQuery({
    queryKey: ["admin", "content", "ai-jobs", selectedArticleId],
    queryFn: () => fetchAdminContentAiJobs(selectedArticleId!),
    enabled: Boolean(selectedArticleId),
    refetchInterval: 6_000,
  });

  const createArticle = useMutation({
    mutationFn: () => {
      const title = newTitle.trim() || "Yangi maqola";
      const slug = newSlug.trim() || slugify(title) || `draft-${Date.now()}`;
      return postAdminContentArticleCreate({
        slug,
        locale,
        title,
        category: "blog",
        content: `# ${title}\n\n`,
        excerpt: "",
        meta_description: "",
        seo_title: title.slice(0, 60),
      });
    },
    onSuccess: (res) => {
      toast.success("Yangi maqola yaratildi — AI ish maydoni tayyor");
      setSelectedArticleId(res.id);
      void qc.invalidateQueries({ queryKey: ["admin", "content", "articles"] });
      setNewTitle("");
      setNewSlug("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const groups = articles.data?.results ?? [];
  const jobHistory = jobs.data ?? [];

  const compareBaseline = useMemo(() => {
    if (!article.data) return "";
    return article.data.content ?? "";
  }, [article.data]);

  const extraInput = useMemo(
    () => ({
      topic: topic.trim() || undefined,
      instructions: instructions.trim() || undefined,
      tone,
      audience: audience.trim() || undefined,
      length,
      brief: [topic, instructions].filter(Boolean).join(" — ").slice(0, 500) || undefined,
    }),
    [topic, instructions, tone, audience, length],
  );

  return (
    <div className="space-y-6">
      <ContentAiProviderDiagnostics />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <AdminSectionCard
            title="Maqola"
            description="Mavjud maqolani tanlang yoki yangisini yarating."
          >
            <div className="mb-3 flex gap-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && setDebounced(search.trim())}
                placeholder="Qidiruv: sarlavha, slug"
              />
              <Button type="button" variant="secondary" size="icon" onClick={() => setDebounced(search.trim())}>
                <Search className="size-4" />
              </Button>
            </div>

            <AdminQueryBoundary
              isLoading={articles.isLoading}
              isError={articles.isError}
              error={articles.error}
              onRetry={() => void articles.refetch()}
            >
              {!groups.length ? (
                <EmptyState title="Maqola yo‘q" description="Yangi maqola yarating yoki qidiruvni o‘zgartiring." />
              ) : (
                <ul className="max-h-[280px] space-y-1 overflow-y-auto rounded-xl border border-border p-1">
                  {groups.map((g) => {
                    const id = pickArticleLocaleId(g, locale as "uz");
                    if (!id) return null;
                    const active = id === selectedArticleId;
                    return (
                      <li key={g.slug}>
                        <button
                          type="button"
                          onClick={() => setSelectedArticleId(id)}
                          className={`flex w-full flex-col rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                            active ? "bg-primary/10 text-primary" : "hover:bg-muted/80"
                          }`}
                        >
                          <span className="font-medium line-clamp-1">{g.title_primary}</span>
                          <span className="text-xs text-muted-foreground">{g.slug}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </AdminQueryBoundary>

            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">Yangi maqola</p>
              <Label htmlFor="new-title">Sarlavha</Label>
              <Input
                id="new-title"
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  if (!newSlug) setNewSlug(slugify(e.target.value));
                }}
                placeholder="Mavzu sarlavhasi"
              />
              <Label htmlFor="new-slug">Slug</Label>
              <Input id="new-slug" value={newSlug} onChange={(e) => setNewSlug(slugify(e.target.value))} />
              <Button
                type="button"
                className="w-full"
                disabled={createArticle.isPending}
                onClick={() => createArticle.mutate()}
              >
                <Plus className="mr-2 size-4" />
                Yaratish
              </Button>
            </div>
          </AdminSectionCard>

          <AdminSectionCard title="Parametrlar" description="AI operatsiyalari uchun qo‘shimcha kontekst.">
            <div className="grid gap-3">
              <div>
                <Label>Locale</Label>
                <Select value={locale} onValueChange={setLocale}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="uz">O‘zbek</SelectItem>
                    <SelectItem value="ru">Русский</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Ton</Label>
                <Select value={tone} onValueChange={setTone}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="friendly">Do‘stona</SelectItem>
                    <SelectItem value="expert">Ekspert</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Auditoriya</Label>
                <Input value={audience} onChange={(e) => setAudience(e.target.value)} />
              </div>
              <div>
                <Label>Uzunlik</Label>
                <Select value={length} onValueChange={setLength}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="short">Qisqa</SelectItem>
                    <SelectItem value="medium">O‘rta</SelectItem>
                    <SelectItem value="long">Uzun</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Mavzu</Label>
                <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Asosiy mavzu" />
              </div>
              <div>
                <Label>Ko‘rsatmalar</Label>
                <Textarea
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  rows={4}
                  placeholder="Maxsus talablar, kalit so‘zlar, cheklovlar…"
                />
              </div>
            </div>
          </AdminSectionCard>
        </div>

        <div className="space-y-4">
          {!selectedArticleId ? (
            <EmptyState
              title="Ish maydoni"
              description="Chapdan maqola tanlang yoki yangi qoralama yarating."
            />
          ) : (
            <>
              <AdminSectionCard
                title={article.data?.title ?? "…"}
                description={
                  article.data
                    ? `${article.data.slug} · ${article.data.locale.toUpperCase()} · rev ${article.data.content_revision}`
                    : "Yuklanmoqda…"
                }
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link to="/admin/content/articles/$articleId" params={{ articleId: selectedArticleId }}>
                      To‘liq tahrir
                    </Link>
                  </Button>
                }
              >
                <p className="mb-3 text-xs text-muted-foreground">
                  Operatsiyalar: {OPERATIONS.map((o) => o.label).join(" · ")}. Natijani qo‘llashdan oldin
                  inson tasdiqi talab qilinadi.
                </p>
                <ContentAiWizard
                  articleId={selectedArticleId}
                  extraInput={extraInput}
                  onApplied={() => {
                    void article.refetch();
                    void navigate({
                      to: "/admin/content/articles/$articleId",
                      params: { articleId: selectedArticleId },
                    });
                  }}
                />
              </AdminSectionCard>

              <AdminSectionCard title="Matn solishtirish" description="Joriy qoralama va oxirgi AI natijasi.">
                <div className="grid gap-3 lg:grid-cols-2">
                  <div>
                    <p className="mb-1 text-xs font-medium text-muted-foreground">Joriy matn</p>
                    <pre className="max-h-48 overflow-auto rounded-lg border bg-muted/30 p-3 text-[11px] whitespace-pre-wrap">
                      {compareBaseline.slice(0, 4000) || "—"}
                    </pre>
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-medium text-muted-foreground">Oxirgi AI natija</p>
                    <pre className="max-h-48 overflow-auto rounded-lg border bg-muted/30 p-3 text-[11px] whitespace-pre-wrap">
                      {JSON.stringify(jobHistory[0]?.result_payload ?? {}, null, 2)}
                    </pre>
                  </div>
                </div>
              </AdminSectionCard>

              <AdminSectionCard title="Job tarixi" description="Shu maqola bo‘yicha AI ishlar.">
                {!jobHistory.length ? (
                  <p className="text-sm text-muted-foreground">Hali job yo‘q.</p>
                ) : (
                  <ul className="space-y-2">
                    {jobHistory.slice(0, 12).map((j) => (
                      <li
                        key={j.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        <span className="font-medium">{j.operation}</span>
                        <Badge variant="outline">{j.status}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {j.provider} · ${j.estimated_cost_usd}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </AdminSectionCard>
            </>
          )}
        </div>
      </div>
    </div>
  );
}