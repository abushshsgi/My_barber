import { useEffect, useState } from "react";
import { fetchProductGuidesHelp } from "@/lib/product-guides-api";
import { PageTitle } from "@/components/admin/PageTitle";

export function AdminAcademyPage() {
  const [guides, setGuides] = useState<Array<{ stable_id: string; title: string; description: string }>>([]);

  useEffect(() => {
    fetchProductGuidesHelp()
      .then((data) => {
        const flat = data.categories.flatMap((c) => c.guides);
        setGuides(flat);
      })
      .catch(() => setGuides([]));
  }, []);

  return (
    <div className="space-y-6 p-6">
      <PageTitle title="Admin Academy" subtitle="Rolga mos interaktiv qo'llanmalar" />
      <ul className="grid gap-3 md:grid-cols-2">
        {guides.map((g) => (
          <li key={g.stable_id} className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-bold">{g.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{g.description}</p>
            <p className="mt-2 font-mono text-xs text-muted-foreground">{g.stable_id}</p>
          </li>
        ))}
      </ul>
      {guides.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Qo'llanmalar yuklanmadi. Backend da `python manage.py seed_product_guides` ishga tushiring.
        </p>
      ) : null}
    </div>
  );
}