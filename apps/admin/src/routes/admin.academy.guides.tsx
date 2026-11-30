import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { fetchProductGuidesAdminList } from "@/lib/product-guides-api";
import { PageTitle } from "@/components/admin/PageTitle";

export const Route = createFileRoute("/admin/academy/guides")({
  component: AdminGuideManagementPage,
});

function AdminGuideManagementPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    fetchProductGuidesAdminList()
      .then((data) => setRows(data.guides))
      .catch(() => setRows([]));
  }, []);

  return (
    <div className="space-y-4 p-6">
      <PageTitle title="Guide boshqaruvi" subtitle="Nashr va statistika" />
      <div className="overflow-x-auto rounded-xl border">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left">
              <th className="p-3">stable_id</th>
              <th className="p-3">audience</th>
              <th className="p-3">status</th>
              <th className="p-3">completions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.stable_id)} className="border-b">
                <td className="p-3 font-mono text-xs">{String(row.stable_id)}</td>
                <td className="p-3">{String(row.audience)}</td>
                <td className="p-3">{String(row.status)}</td>
                <td className="p-3">{String(row.completions ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}