import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  deleteAdminContentMedia,
  fetchAdminContentMedia,
  patchAdminContentMedia,
  uploadAdminContentMedia,
} from "@/lib/admin-api";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/content/media")({
  component: ContentMediaLibraryPage,
});

function ContentMediaLibraryPage() {
  const qc = useQueryClient();
  const [folder, setFolder] = useState("");
  const [q, setQ] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const list = useQuery({
    queryKey: ["admin", "content", "media", folder, q],
    queryFn: () => fetchAdminContentMedia({ folder, q }),
  });
  const upload = useMutation({
    mutationFn: (file: File) => uploadAdminContentMedia(file, folder || "general"),
    onSuccess: () => {
      toast.success("Yuklandi");
      void qc.invalidateQueries({ queryKey: ["admin", "content", "media"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AdminSectionCard
      title="Media kutubxonasi"
      description="Faqat content/editorial/ — Morf private rasmlaridan ajratilgan."
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <Input placeholder="Papka" value={folder} onChange={(e) => setFolder(e.target.value)} className="max-w-xs" />
        <Button size="sm" variant={view === "grid" ? "default" : "outline"} onClick={() => setView("grid")}>
          Grid
        </Button>
        <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => setView("list")}>
          Ro&apos;yxat
        </Button>
        <label className="inline-flex cursor-pointer items-center">
          <span className="sr-only">Yuklash</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
            }}
          />
          <Button size="sm" type="button" asChild>
            <span>Rasm yuklash</span>
          </Button>
        </label>
      </div>
      <AdminQueryBoundary
        isLoading={list.isLoading}
        isError={list.isError}
        error={list.error}
        onRetry={() => void list.refetch()}
      >
        {list.data ? (
          <div className={view === "grid" ? "grid grid-cols-2 gap-4 md:grid-cols-4" : "space-y-3"}>
            {list.data.results.map((row) => (
              <MediaCard
                key={row.id}
                row={row}
                view={view}
                onChange={() => void qc.invalidateQueries({ queryKey: ["admin", "content", "media"] })}
              />
            ))}
          </div>
        ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}

function MediaCard({
  row,
  view,
  onChange,
}: {
  row: Awaited<ReturnType<typeof fetchAdminContentMedia>>["results"][number];
  view: "grid" | "list";
  onChange: () => void;
}) {
  const [alt, setAlt] = useState(row.alt_text);
  const saveAlt = useMutation({
    mutationFn: () => patchAdminContentMedia(row.id, { alt_text: alt }),
    onSuccess: () => {
      toast.success("ALT saqlandi");
      onChange();
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteAdminContentMedia(row.id),
    onSuccess: () => {
      toast.success("O'chirildi");
      onChange();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className={`rounded-xl border border-border p-3 ${view === "list" ? "flex gap-4" : ""}`}>
      <img src={row.url} alt={row.alt_text || row.original_filename} className="h-32 w-full rounded-lg object-cover" />
      <div className="mt-2 min-w-0 flex-1 space-y-2">
        <p className="truncate text-xs text-muted-foreground">
          {row.original_filename} · {Math.round(row.byte_size / 1024)} KB
          {row.width ? ` · ${row.width}×${row.height}` : null} · {row.usage_count} ishlatilgan
        </p>
        <Input value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="ALT matn" className="h-8 text-xs" />
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => saveAlt.mutate()}>
            ALT saqlash
          </Button>
          <Button size="sm" variant="ghost" onClick={() => remove.mutate()}>
            O&apos;chirish
          </Button>
        </div>
      </div>
    </div>
  );
}