import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ListOrdered, PenLine } from "lucide-react";
import { AdminPageShell, AdminQuickLink } from "@/components/admin/AdminPageShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { Button } from "@/components/ui/button";
import { fetchProductGuidesHelp } from "@/lib/product-guides-api";

export function AdminAcademyPage() {
  const guidesQ = useQuery({
    queryKey: ["admin", "academy", "help"],
    queryFn: fetchProductGuidesHelp,
  });

  const guides =
    guidesQ.data?.categories.flatMap((c) =>
      c.guides.map((g) => ({ ...g, category: c.id })),
    ) ?? [];

  return (
    <AdminPageShell
      title="Admin Academy"
      description="Inventory asosidagi interaktiv qo'llanmalar — demo rejim xavfsiz, spotlight maqsadlari aniq."
      actions={
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/academy/guides/editor">Guide editor</Link>
        </Button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <AdminQuickLink to="/admin/academy/guides" label="Guide ro'yxati" hint="Nashr va completions" icon={ListOrdered} />
        <AdminQuickLink to="/admin/academy/guides/editor" label="Tahrirlash" hint="Spotlight target_id" icon={PenLine} />
        <AdminQuickLink to="/admin/ai-control" label="AI Control" hint="Provider va byudjet" icon={BookOpen} />
      </div>

      {guidesQ.isLoading ? (
        <CardSkeleton className="h-48" />
      ) : guidesQ.isError ? (
        <EmptyState title="Qo'llanmalar yuklanmadi" description="API va seed_route_guides holatini tekshiring." />
      ) : guides.length === 0 ? (
        <EmptyState
          title="Guide yo'q"
          description="Backend: python manage.py seed_route_guides"
          icon={BookOpen}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {guides.map((g) => (
            <li
              key={g.stable_id}
              className="rounded-2xl border border-border bg-card p-4 shadow-card hover:border-foreground/15 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{g.category}</p>
              <h2 className="font-heading font-semibold text-foreground mt-1">{g.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground line-clamp-3">{g.description}</p>
              <p className="mt-3 font-mono text-[10px] text-muted-foreground">{g.stable_id}</p>
            </li>
          ))}
        </ul>
      )}
    </AdminPageShell>
  );
}