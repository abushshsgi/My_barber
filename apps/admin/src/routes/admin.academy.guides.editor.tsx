import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { apiJson } from "@/lib/api";

export const Route = createFileRoute("/admin/academy/guides/editor")({
  component: GuideEditorPage,
});

type GuideListRow = {
  id: string;
  stable_id: string;
  audience: string;
  category: string;
  status: string;
};

function GuideEditorPage() {
  const [rows, setRows] = useState<GuideListRow[]>([]);
  const [stableId, setStableId] = useState("user.custom.route");
  const [audience, setAudience] = useState("user");
  const [category, setCategory] = useState("general");
  const [routePattern, setRoutePattern] = useState("/help-center");
  const [titleUz, setTitleUz] = useState("Yangi qo'llanma");
  const [bodyUz, setBodyUz] = useState("Bu sahifa haqida qisqa yo'riqnoma.");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    apiJson<{ guides: GuideListRow[] }>("/api/v1/admin/product-guides/")
      .then((d) => setRows(d.guides))
      .catch(() => setRows([]));
  }, [status]);

  const publish = async (id: string) => {
    await apiJson(`/api/v1/admin/product-guides/${id}/publish/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setStatus(`published ${id}`);
  };

  const saveDraft = async () => {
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
          stable_step_id: "main",
          step_kind: "spotlight",
          target_id: "page.main",
          translations: {
            uz: { title: "Panel", body: bodyUz, primary_cta: "Keyingi", secondary_cta: "Skip" },
            ru: { title: "Панель", body: bodyUz, primary_cta: "Далее", secondary_cta: "Skip" },
            en: { title: "Panel", body: bodyUz, primary_cta: "Next", secondary_cta: "Skip" },
          },
        },
      ],
    };
    const res = await apiJson<{ id: string }>("/api/v1/admin/product-guides/upsert/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await publish(res.id);
    setStatus(`saved ${stableId}`);
  };

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Guide editor</h1>
          <p className="text-sm text-muted-foreground">YAMLsiz — API orqali draft va publish</p>
        </div>
        <Link to="/admin/academy/guides" className="text-sm underline">
          Ro&apos;yxatga qaytish
        </Link>
      </header>

      <section className="grid max-w-2xl gap-3">
        <label className="grid gap-1 text-sm">
          stable_id
          <input className="rounded border px-2 py-1" value={stableId} onChange={(e) => setStableId(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          audience
          <select className="rounded border px-2 py-1" value={audience} onChange={(e) => setAudience(e.target.value)}>
            <option value="user">user</option>
            <option value="admin">admin</option>
            <option value="barber">barber</option>
            <option value="mobile">mobile</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          category
          <input className="rounded border px-2 py-1" value={category} onChange={(e) => setCategory(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          route pattern
          <input
            className="rounded border px-2 py-1"
            value={routePattern}
            onChange={(e) => setRoutePattern(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          title (UZ — RU/EN auto mirror in quick edit)
          <input className="rounded border px-2 py-1" value={titleUz} onChange={(e) => setTitleUz(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          body (UZ)
          <textarea className="min-h-24 rounded border px-2 py-1" value={bodyUz} onChange={(e) => setBodyUz(e.target.value)} />
        </label>
        <button
          type="button"
          className="w-fit rounded bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          onClick={() => void saveDraft()}
        >
          Saqlash va nashr qilish
        </button>
        {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}
      </section>

      <section>
        <h2 className="mb-2 font-bold">Mavjud guide&apos;lar ({rows.length})</h2>
        <ul className="max-h-64 overflow-y-auto text-xs font-mono">
          {rows.map((r) => (
            <li key={r.stable_id}>
              {r.stable_id} — {r.audience} — {r.status}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}