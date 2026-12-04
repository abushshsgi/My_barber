import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { fetchProductGuidesAdminList } from "@/lib/product-guides-api";

type GuideEditorSearch = {
  stableId?: string;
};

export const Route = createFileRoute("/admin/academy/guides/editor")({
  validateSearch: (search: Record<string, unknown>): GuideEditorSearch => ({
    stableId: typeof search.stableId === "string" && search.stableId.trim() ? search.stableId.trim() : undefined,
  }),
  component: GuideEditorPage,
});

type GuideListRow = {
  id: string;
  stable_id: string;
  audience: string;
  category: string;
  status: string;
};

function defaultSpotlightTarget(audience: string, routePattern: string): string {
  const low = routePattern.toLowerCase();
  if (audience === "admin" || low.startsWith("/admin")) {
    if (low.includes("content")) return "content.editor";
    if (low.includes("academy") || low.includes("guide")) return "admin.academy";
    if (low.includes("morph")) return "morph.queue";
    if (low.includes("parvarish") || low.includes("scanner")) return "scanner.analyze";
    return "admin.nav";
  }
  if (audience === "barber" || low.startsWith("/barber")) return "barber.nav";
  return "page.main";
}

function GuideEditorPage() {
  const { stableId: stableIdFromSearch } = Route.useSearch();
  const qc = useQueryClient();
  const [stableId, setStableId] = useState(stableIdFromSearch ?? "admin.custom.route");
  const [audience, setAudience] = useState("admin");
  const [category, setCategory] = useState("general");
  const [routePattern, setRoutePattern] = useState("/admin/content");
  const [spotlightTarget, setSpotlightTarget] = useState("content.editor");
  const [titleUz, setTitleUz] = useState("Yangi qo'llanma");
  const [bodyUz, setBodyUz] = useState("Bu sahifa haqida qisqa yo'riqnoma.");

  const listQ = useQuery({
    queryKey: ["admin", "product-guides"],
    queryFn: fetchProductGuidesAdminList,
  });

  const rows = (listQ.data?.guides ?? []) as GuideListRow[];

  useEffect(() => {
    if (stableIdFromSearch) {
      setStableId(stableIdFromSearch);
      const row = rows.find((r) => r.stable_id === stableIdFromSearch);
      if (row) {
        setAudience(row.audience);
        setCategory(row.category);
      }
    }
  }, [stableIdFromSearch, rows]);

  useEffect(() => {
    setSpotlightTarget((prev) => {
      const next = defaultSpotlightTarget(audience, routePattern);
      return prev === "content.editor" || prev === "page.main" ? next : prev;
    });
  }, [audience, routePattern]);

  const previewSteps = useMemo(
    () => [
      {
        stable_step_id: "intro",
        step_kind: "welcome",
        meta: { icon: "book-open", illustration: "anim-book-open" },
        translations: { uz: { title: titleUz, body: bodyUz } },
      },
      {
        stable_step_id: "spotlight-primary",
        step_kind: "spotlight",
        target_id: spotlightTarget,
        meta: { icon: "mouse-pointer-click" },
        translations: { uz: { title: titleUz, body: bodyUz } },
      },
      {
        stable_step_id: "done",
        step_kind: "complete",
        translations: { uz: { title: "Tayyor", body: "Qo'llanma yakunlandi." } },
      },
    ],
    [titleUz, bodyUz, spotlightTarget],
  );

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        stable_id: stableId,
        audience,
        category,
        route_patterns: [routePattern],
        translations: {
          uz: { title: titleUz, description: bodyUz, completion_message: "Tayyor" },
          ru: { title: titleUz, description: bodyUz, completion_message: "Готово" },
          en: { title: titleUz, description: bodyUz, completion_message: "Done" },
        },
        steps: [
          {
            stable_step_id: "intro",
            step_kind: "welcome",
            meta: { icon: "book-open", illustration: "anim-book-open" },
            translations: {
              uz: { title: titleUz, body: bodyUz, primary_cta: "Keyingi", secondary_cta: "Skip" },
              ru: { title: titleUz, body: bodyUz, primary_cta: "Далее", secondary_cta: "Skip" },
              en: { title: titleUz, body: bodyUz, primary_cta: "Next", secondary_cta: "Skip" },
            },
          },
          {
            stable_step_id: "spotlight-primary",
            step_kind: "spotlight",
            target_id: spotlightTarget,
            meta: { icon: "mouse-pointer-click" },
            translations: {
              uz: { title: titleUz, body: bodyUz, primary_cta: "Keyingi", secondary_cta: "Skip" },
              ru: { title: titleUz, body: bodyUz, primary_cta: "Далее", secondary_cta: "Skip" },
              en: { title: titleUz, body: bodyUz, primary_cta: "Next", secondary_cta: "Skip" },
            },
          },
          {
            stable_step_id: "done",
            step_kind: "complete",
            translations: {
              uz: { title: "Tayyor", body: "Qo'llanma yakunlandi.", primary_cta: "Yopish" },
              ru: { title: "Готово", body: "Гайд завершён.", primary_cta: "Закрыть" },
              en: { title: "Done", body: "Guide complete.", primary_cta: "Close" },
            },
          },
        ],
      };
      const res = await apiJson<{ id: string }>("/api/v1/admin/product-guides/upsert/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await apiJson(`/api/v1/admin/product-guides/${res.id}/publish/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      return res.id;
    },
    onSuccess: (id) => {
      toast.success(`Guide nashr qilindi (${id})`);
      void qc.invalidateQueries({ queryKey: ["admin", "product-guides"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Saqlash xato"),
  });

  const loadExisting = (row: GuideListRow) => {
    setStableId(row.stable_id);
    setAudience(row.audience);
    setCategory(row.category);
    toast.message(`Tahrirlash: ${row.stable_id} — matnni yangilang va saqlang.`);
  };

  return (
    <div className="space-y-8 p-4 sm:p-6 lg:p-8 max-w-[1200px]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-3xl font-semibold">Guide editor</h1>
          <p className="text-sm text-muted-foreground mt-1">API orqali draft, aniq spotlight target va preview</p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/admin/academy/guides">Ro&apos;yxatga</Link>
        </Button>
      </header>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="stable_id">stable_id</Label>
            <Input id="stable_id" value={stableId} onChange={(e) => setStableId(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>audience</Label>
            <Select value={audience} onValueChange={setAudience}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">user</SelectItem>
                <SelectItem value="admin">admin</SelectItem>
                <SelectItem value="barber">barber</SelectItem>
                <SelectItem value="mobile">mobile</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="category">category</Label>
            <Input id="category" value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="route">route pattern</Label>
            <Input id="route" value={routePattern} onChange={(e) => setRoutePattern(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="target">spotlight target_id</Label>
            <Input
              id="target"
              value={spotlightTarget}
              onChange={(e) => setSpotlightTarget(e.target.value)}
              placeholder="content.editor, admin.nav, barber.bookings…"
            />
            <p className="text-xs text-muted-foreground">
              Default: inventory qoidalariga mos ({defaultSpotlightTarget(audience, routePattern)}). `page.main` faqat
              oxirgi variant.
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="title">sarlavha (UZ)</Label>
            <Input id="title" value={titleUz} onChange={(e) => setTitleUz(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="body">matn (UZ)</Label>
            <Textarea id="body" className="min-h-24" value={bodyUz} onChange={(e) => setBodyUz(e.target.value)} />
          </div>
          <Button type="button" disabled={saveMut.isPending} onClick={() => saveMut.mutate()}>
            Saqlash va nashr qilish
          </Button>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="font-medium">Preview (qadamlar)</h2>
            <pre className="mt-2 max-h-72 overflow-auto rounded-xl border bg-muted/40 p-3 text-xs font-mono">
              {JSON.stringify(previewSteps, null, 2)}
            </pre>
          </div>

          <div>
            <h2 className="font-medium mb-2">Mavjud guide&apos;lar ({rows.length})</h2>
            {listQ.isLoading ? (
              <CardSkeleton className="h-32" />
            ) : (
              <ul className="max-h-64 space-y-1 overflow-y-auto rounded-xl border p-2 text-xs">
                {rows.map((r) => (
                  <li key={r.stable_id}>
                    <button
                      type="button"
                      className="w-full rounded px-2 py-1 text-left font-mono hover:bg-muted"
                      onClick={() => loadExisting(r)}
                    >
                      {r.stable_id} — {r.audience} — {r.status}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}