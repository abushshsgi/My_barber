import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { fetchAdminGlossary, postAdminGlossary } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/content/glossary")({
  component: GlossaryPage,
});

function GlossaryPage() {
  const qc = useQueryClient();
  const [target, setTarget] = useState("ru");
  const [term, setTerm] = useState("");
  const [translation, setTranslation] = useState("");
  const list = useQuery({
    queryKey: ["admin", "glossary", target],
    queryFn: () => fetchAdminGlossary({ source_locale: "uz", target_locale: target }),
  });
  const add = useMutation({
    mutationFn: () =>
      postAdminGlossary({
        source_locale: "uz",
        target_locale: target,
        source_term: term,
        preferred_translation: translation,
      }),
    onSuccess: () => {
      toast.success("Glossary qo'shildi");
      setTerm("");
      setTranslation("");
      void qc.invalidateQueries({ queryKey: ["admin", "glossary", target] });
    },
  });

  return (
    <div className="space-y-4">
      <Link to="/admin/content/translations" className="text-sm text-muted-foreground hover:text-foreground">
        ← Tarjimalar
      </Link>
      <h1 className="font-heading text-2xl font-semibold">Tarjima glossariyasi</h1>
      <p className="text-sm text-muted-foreground">AI tarjima joblarida qat&apos;iy terminlar sifatida yuboriladi.</p>
      <Button size="sm" variant={target === "ru" ? "default" : "outline"} onClick={() => setTarget("ru")}>
        UZ → RU
      </Button>
      <Button size="sm" className="ml-2" variant={target === "en" ? "default" : "outline"} onClick={() => setTarget("en")}>
        UZ → EN
      </Button>
      <div className="flex flex-wrap gap-2">
        <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Manba termin" />
        <Input value={translation} onChange={(e) => setTranslation(e.target.value)} placeholder="Tarjima" />
        <Button size="sm" disabled={!term || !translation} onClick={() => add.mutate()}>
          Saqlash
        </Button>
      </div>
      <ul className="space-y-1 text-sm">
        {(list.data?.terms ?? []).map((t) => (
          <li key={t.id} className="rounded-lg border border-border px-3 py-2">
            <span className="font-medium">{t.source_term}</span>
            <span className="text-muted-foreground"> → {t.preferred_translation}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}