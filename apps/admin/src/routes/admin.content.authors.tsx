import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAdminContentAuthors } from "@/lib/admin-api";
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
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin/content/authors")({
  component: ContentAuthorsPage,
});

function ContentAuthorsPage() {
  const q = useQuery({ queryKey: ["admin", "content", "authors"], queryFn: fetchAdminContentAuthors });
  return (
    <AdminSectionCard title="Mualliflar" description="Blog mualliflari — barcha o'zgarishlar bazada saqlanadi.">
      <AdminQueryBoundary isLoading={q.isLoading} isError={q.isError} error={q.error} onRetry={() => void q.refetch()}>
        {q.data ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Slug</TableHead>
                <TableHead>Ism</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Holat</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {q.data.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.slug}</TableCell>
                  <TableCell>{row.display_name}</TableCell>
                  <TableCell>{row.role || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={row.is_active ? "default" : "secondary"}>
                      {row.is_active ? "Faol" : "Nofaol"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </AdminQueryBoundary>
    </AdminSectionCard>
  );
}