import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  fetchAdminTranslationMemory,
  postAdminTranslationMemory,
  postAdminTranslationMemoryApprove,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/content/translation-memory")({
  component: TranslationMemoryPage,
});

function TranslationMemoryPage() {
  const qc = useQueryClient();
  const [target, setTarget] = useState("ru");
  const [sourceText, setSourceText] = useState("");
  const [targetText, setTargetText] = useState("");
  const list = useQuery({
    queryKey: ["admin", "translation-memory", target],
    queryFn: () => fetchAdminTranslationMemory(target),
  });
  const add = useMutation({
    mutationFn: () =>
      postAdminTranslationMemory({
        source_locale: "uz",
        target_locale: target,
        source_text: sourceText,
        target_text: targetText,
      }),
    onSuccess: () => {
      toast.success("TM yozuvi saqlandi");
      setSourceText("");
      setTargetText("");
      void qc.invalidateQueries({ queryKey: ["admin", "translation-memory", target] });
    },
  });
  const approve = useMutation({
    mutationFn: (id: string) => postAdminTranslationMemoryApprove(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "translation-memory", target] }),
  });

  return (
    <div className="space-y-4">
      <Link to="/admin/content/translations" className="text-sm text-muted-foreground hover:text-foreground">
        ← Tarjimalar
      </Link>
      <h1 className="font-heading text-2xl font-semibold">Translation Memory</h1>
      <div className="flex gap-2">
        {["ru", "en"].map((loc) => (
          <Button key={loc} size="sm" variant={target === loc ? "default" : "outline"} onClick={() => setTarget(loc)}>
            → {loc.toUpperCase()}
          </Button>
        ))}
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <textarea
          className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder="Manba matn (UZ)"
        />
        <textarea
          className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={targetText}
          onChange={(e) => setTargetText(e.target.value)}
          placeholder="Tarjima"
        />
      </div>
      <Button size="sm" disabled={!sourceText || !targetText || add.isPending} onClick={() => add.mutate()}>
        Qo'shish
      </Button>
      <ul className="space-y-2 text-sm">
        {(list.data?.entries ?? []).map((e) => (
          <li key={e.id} className="rounded-xl border border-border p-3">
            <div className="grid gap-2 md:grid-cols-2">
              <p>{e.source_text}</p>
              <p className="text-muted-foreground">{e.target_text}</p>
            </div>
            {!e.is_approved ? (
              <Button className="mt-2" size="sm" variant="outline" onClick={() => approve.mutate(e.id)}>
                Tasdiqlash
              </Button>
            ) : (
              <span className="mt-2 inline-block text-xs text-emerald-700">Tasdiqlangan</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}