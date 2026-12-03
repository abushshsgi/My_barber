import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentNewsletter } from "@/lib/admin-api";
import { AdminQueryBoundary } from "@/components/admin/AdminQueryBoundary";
import { AdminSectionCard } from "@/components/admin/AdminPageShell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/content/newsletter")({
  component: ContentNewsletterPage,
});

function ContentNewsletterPage() {
  const q = useQuery({
    queryKey: ["admin", "content", "newsletter"],
    queryFn: () => fetchAdminContentNewsletter(),
  });
  return (
    <AdminSectionCard
      title="Newsletter obunachilari"
      description="Rozilik yozuvi bilan saqlangan email ro'yxati (GDPR-aware)."
    >
      <AdminQueryBoundary isLoading={q.isLoading} isError={q.isError} error={q.error} onRetry={() => void q.refetch()}>
        {q.data ? (
          <>
            <p className="mb-3 text-xs text-muted-foreground">Jami: {q.data.count}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Locale</TableHead>
                  <TableHead>Manba</TableHead>
                  <TableHead>Sana</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.results.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.email}</TableCell>
                    <TableCell>{row.locale}</TableCell>
                    <TableCell className="text-xs">{row.source_path}</TableCell>
                    <TableCell className="text-xs">
                      {new Date(row.created_at).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}