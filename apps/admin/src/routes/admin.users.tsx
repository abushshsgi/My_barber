import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { fetchAdminUsers, patchAdminUser, PAGE_SIZE } from "@/lib/admin-api";
import { uzRegionLabel } from "@/lib/uz-regions";
import { AdminPageShell } from "@/components/admin/AdminPageShell";
import { FilterToolbar } from "@/components/admin/FilterToolbar";
import { Pagination } from "@/components/admin/Pagination";
import { TableSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/users")({
  component: UsersRoute,
});

const PROVIDER_LABEL: Record<string, string> = {
  google: "Google",
  telegram: "Telegram",
  phone: "Telefon",
  email: "Email",
  email_otp: "Email OTP",
  password: "Parol",
};

function UsersRoute() {
  const { pathname } = useLocation();
  if (pathname !== "/admin/users") {
    return <Outlet />;
  }
  return <UsersPage />;
}

function UsersPage() {
  const search = Route.useSearch() as {
    q?: unknown;
    region?: unknown;
    page?: unknown;
    provider?: unknown;
    status?: unknown;
    date_from?: unknown;
    date_to?: unknown;
    ordering?: unknown;
  };
  const q = typeof search.q === "string" ? search.q : "";
  const region = typeof search.region === "string" ? search.region : "";
  const provider = typeof search.provider === "string" ? search.provider : "";
  const status = typeof search.status === "string" ? search.status : "";
  const dateFrom = typeof search.date_from === "string" ? search.date_from : "";
  const dateTo = typeof search.date_to === "string" ? search.date_to : "";
  const ordering = typeof search.ordering === "string" ? search.ordering : "-date_joined";
  const pageRaw = typeof search.page === "number" ? search.page : Number(search.page);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();

  const usersQ = useQuery({
    queryKey: ["admin", "users", { q, region, page, provider, status, dateFrom, dateTo, ordering }],
    queryFn: () =>
      fetchAdminUsers({
        q,
        region,
        page,
        provider,
        status,
        date_from: dateFrom,
        date_to: dateTo,
        ordering,
      }),
  });

  const patchUser = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof patchAdminUser>[1] }) =>
      patchAdminUser(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
      toast.success("Mijoz yangilandi");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const data = usersQ.data;
  const setSearch = (patch: Record<string, unknown>) =>
    navigate({ search: (prev: Record<string, unknown>) => ({ ...prev, ...patch, page: 1 }) });

  return (
    <AdminPageShell
      title="Mijozlar"
      description={
        <>
          Autentifikatsiya ko&apos;rinishi, qidiruv va filtrlash. Statistika:{" "}
          <Link to="/admin/statistics/users" className="underline underline-offset-2 hover:text-foreground">
            Statistikalar → Mijozlar
          </Link>
          .
        </>
      }
    >
      <FilterToolbar
        search={q}
        onSearchChange={(v) => setSearch({ q: v })}
        region={region}
        onRegionChange={(v) => setSearch({ region: v })}
        searchPlaceholder="ID, ism, telefon yoki email..."
      >
        <Select value={provider || "all"} onValueChange={(v) => setSearch({ provider: v === "all" ? "" : v })}>
          <SelectTrigger className="w-44 bg-card">
            <SelectValue placeholder="Provayder" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha provayderlar</SelectItem>
            <SelectItem value="google">Google</SelectItem>
            <SelectItem value="telegram">Telegram / telefon</SelectItem>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="password">Parol bor</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status || "all"} onValueChange={(v) => setSearch({ status: v === "all" ? "" : v })}>
          <SelectTrigger className="w-40 bg-card">
            <SelectValue placeholder="Holat" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha holat</SelectItem>
            <SelectItem value="active">Faol</SelectItem>
            <SelectItem value="blocked">Bloklangan</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={dateFrom}
          onChange={(e) => setSearch({ date_from: e.target.value })}
          className="w-40 bg-card"
          aria-label="Ro'yxatdan boshlanish sanasi"
        />
        <Input
          type="date"
          value={dateTo}
          onChange={(e) => setSearch({ date_to: e.target.value })}
          className="w-40 bg-card"
          aria-label="Ro'yxatdan tugash sanasi"
        />
        <Select value={ordering} onValueChange={(v) => setSearch({ ordering: v })}>
          <SelectTrigger className="w-48 bg-card">
            <SelectValue placeholder="Saralash" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="-date_joined">Yangi → eski</SelectItem>
            <SelectItem value="date_joined">Eski → yangi</SelectItem>
            <SelectItem value="-last_login">Oxirgi kirish</SelectItem>
            <SelectItem value="full_name">Ism A→Z</SelectItem>
            <SelectItem value="-id">ID kamayish</SelectItem>
          </SelectContent>
        </Select>
      </FilterToolbar>

      <div className="bg-card rounded-2xl border border-border shadow-card overflow-hidden">
        {usersQ.isLoading ? (
          <TableSkeleton rows={8} cols={9} />
        ) : !data || data.results.length === 0 ? (
          <EmptyState
            title="Mijozlar topilmadi"
            description="Filterlarni o'zgartirib qayta urinib ko'ring."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-6 py-3 font-medium">ID / Mijoz</th>
                    <th className="px-6 py-3 font-medium">Telefon</th>
                    <th className="px-6 py-3 font-medium">Provayder</th>
                    <th className="px-6 py-3 font-medium">Email</th>
                    <th className="px-6 py-3 font-medium">Hudud</th>
                    <th className="px-6 py-3 font-medium text-right">Bronlar</th>
                    <th className="px-6 py-3 font-medium">Ro&apos;yxat / kirish</th>
                    <th className="px-6 py-3 font-medium">Holat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.results.map((u) => (
                    <tr key={u.id} className="hover:bg-background/50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt=""
                              className="size-9 rounded-full object-cover border border-border"
                            />
                          ) : (
                            <div className="size-9 rounded-full bg-muted text-xs font-semibold flex items-center justify-center text-muted-foreground">
                              {u.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <Link
                              to="/admin/users/$userId"
                              params={{ userId: u.id }}
                              className="font-medium text-foreground hover:underline"
                            >
                              {u.name}
                            </Link>
                            <div className="text-xs text-muted-foreground font-mono">#{u.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-foreground tabular-nums">{u.phone}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {(u.linkedProviders.length ? u.linkedProviders : [u.signupMethod]).map((p) => (
                            <span
                              key={p}
                              className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground"
                            >
                              {PROVIDER_LABEL[p] || p}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-foreground">{u.displayEmail || "—"}</div>
                        {u.displayEmail ? (
                          <div className="text-[10px] uppercase font-bold tracking-wide text-muted-foreground">
                            {u.emailVerified ? "Tasdiqlangan" : "Tasdiqlanmagan"}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-6 py-4 text-foreground">
                        {u.regionLabel || uzRegionLabel(u.region)}
                      </td>
                      <td className="px-6 py-4 text-right tabular-nums text-foreground">
                        {u.bookings_count}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground tabular-nums text-xs">
                        <div>{format(new Date(u.created_at), "dd MMM yyyy")}</div>
                        <div>
                          {u.lastLogin ? format(new Date(u.lastLogin), "dd MMM yyyy HH:mm") : "Kirish yo‘q"}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Switch
                            checked={u.is_active}
                            onCheckedChange={(v) =>
                              patchUser.mutate({ id: u.id, body: { is_active: v } })
                            }
                          />
                          <StatusBadge status={u.is_active ? "active" : "inactive"} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.page}
              totalPages={data.total_pages}
              count={data.count}
              pageSize={PAGE_SIZE}
              onPageChange={(p) =>
                navigate({ search: (prev: Record<string, unknown>) => ({ ...prev, page: p }) })
              }
            />
          </>
        )}
      </div>
    </AdminPageShell>
  );
}
