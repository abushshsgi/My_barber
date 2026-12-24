import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import {
  fetchAdminUsers,
  patchAdminUser,
  PAGE_SIZE,
  type RegistrationRangeKey,
} from "@/lib/admin-api";
import { RegistrationAnalyticsPanel } from "@/components/admin/users/RegistrationAnalyticsPanel";
import {
  AuthMethodChips,
  RegistrationMethodBadge,
} from "@/components/admin/users/RegistrationBadges";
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

const RANGE_KEYS: RegistrationRangeKey[] = ["today", "7d", "30d", "year", "custom"];

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function UsersRoute() {
  const { pathname } = useLocation();
  if (pathname !== "/admin/users") {
    return <Outlet />;
  }
  return <UsersPage />;
}

function UsersPage() {
  const search = Route.useSearch() as Record<string, unknown>;
  const q = str(search.q);
  const region = str(search.region);
  const provider = str(search.provider);
  const registrationMethod = str(search.reg);
  const status = str(search.status);
  const emailVerified = str(search.email_verified);
  const hasPhone = str(search.has_phone);
  const lastLogin = str(search.last_login);
  const dateFrom = str(search.date_from);
  const dateTo = str(search.date_to);
  const ordering = str(search.ordering) || "-date_joined";
  const regRangeRaw = str(search.reg_range) as RegistrationRangeKey;
  const regRange: RegistrationRangeKey = RANGE_KEYS.includes(regRangeRaw) ? regRangeRaw : "30d";
  const regFrom = str(search.reg_from);
  const regTo = str(search.reg_to);
  const pageRaw = typeof search.page === "number" ? search.page : Number(search.page);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState(q);
  useEffect(() => setSearchInput(q), [q]);
  useEffect(() => {
    if (searchInput === q) return;
    const t = window.setTimeout(() => setSearch({ q: searchInput }), 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const filters = {
    q,
    region,
    page,
    provider,
    registration_method: registrationMethod,
    status,
    email_verified: emailVerified,
    has_phone: hasPhone,
    last_login: lastLogin,
    date_from: dateFrom,
    date_to: dateTo,
    ordering,
  };
  const usersQ = useQuery({
    queryKey: ["admin", "users", filters],
    queryFn: () => fetchAdminUsers(filters),
    placeholderData: keepPreviousData,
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
  const setAnalyticsRange = (patch: { range: RegistrationRangeKey; from?: string; to?: string }) =>
    navigate({
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        reg_range: patch.range,
        reg_from: patch.range === "custom" ? (patch.from ?? "") : undefined,
        reg_to: patch.range === "custom" ? (patch.to ?? "") : undefined,
      }),
      replace: true,
    });
  const hasActiveFilters = Boolean(
    q ||
    region ||
    provider ||
    registrationMethod ||
    status ||
    emailVerified ||
    hasPhone ||
    lastLogin ||
    dateFrom ||
    dateTo,
  );

  return (
    <AdminPageShell
      title="Mijozlar"
      description={
        <>
          Ro&apos;yxatdan o&apos;tish analitikasi, autentifikatsiya, qidiruv va filtrlash. Batafsil
          statistika:{" "}
          <Link
            to="/admin/statistics/users"
            className="underline underline-offset-2 hover:text-foreground"
          >
            Statistikalar → Mijozlar
          </Link>
          .
        </>
      }
    >
      <RegistrationAnalyticsPanel
        range={regRange}
        dateFrom={regFrom}
        dateTo={regTo}
        onRangeChange={setAnalyticsRange}
        activeMethod={registrationMethod}
        onMethodSelect={(m) => setSearch({ reg: m || undefined })}
      />

      <FilterToolbar
        search={searchInput}
        onSearchChange={setSearchInput}
        region={region}
        onRegionChange={(v) => setSearch({ region: v })}
        searchPlaceholder="ID, ism, email yoki telefon (Telegram)..."
      >
        <Select
          value={registrationMethod || "all"}
          onValueChange={(v) => setSearch({ reg: v === "all" ? undefined : v })}
        >
          <SelectTrigger className="w-48 bg-card" aria-label="Ro'yxat usuli">
            <SelectValue placeholder="Ro'yxat usuli" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha ro&apos;yxat usullari</SelectItem>
            <SelectItem value="google">Google</SelectItem>
            <SelectItem value="telegram">Telegram</SelectItem>
            <SelectItem value="email">Email / Password</SelectItem>
            <SelectItem value="multiple">Bir nechta usul bog&apos;langan</SelectItem>
            <SelectItem value="unknown">Unknown / Legacy</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={provider || "all"}
          onValueChange={(v) => setSearch({ provider: v === "all" ? "" : v })}
        >
          <SelectTrigger className="w-44 bg-card" aria-label="Bog'langan provayder">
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
        <Select
          value={status || "all"}
          onValueChange={(v) => setSearch({ status: v === "all" ? "" : v })}
        >
          <SelectTrigger className="w-40 bg-card" aria-label="Holat">
            <SelectValue placeholder="Holat" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Barcha holat</SelectItem>
            <SelectItem value="active">Faol</SelectItem>
            <SelectItem value="blocked">Bloklangan</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={emailVerified || "all"}
          onValueChange={(v) => setSearch({ email_verified: v === "all" ? undefined : v })}
        >
          <SelectTrigger className="w-44 bg-card" aria-label="Email tasdig'i">
            <SelectValue placeholder="Email" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Email: barchasi</SelectItem>
            <SelectItem value="true">Email tasdiqlangan</SelectItem>
            <SelectItem value="false">Email tasdiqlanmagan / yo&apos;q</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={hasPhone || "all"}
          onValueChange={(v) => setSearch({ has_phone: v === "all" ? undefined : v })}
        >
          <SelectTrigger className="w-40 bg-card" aria-label="Telefon">
            <SelectValue placeholder="Telefon" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Telefon: barchasi</SelectItem>
            <SelectItem value="true">Telefon bor (OTP)</SelectItem>
            <SelectItem value="false">Telefon yo&apos;q</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={lastLogin || "all"}
          onValueChange={(v) => setSearch({ last_login: v === "all" ? undefined : v })}
        >
          <SelectTrigger className="w-44 bg-card" aria-label="Oxirgi kirish">
            <SelectValue placeholder="Oxirgi kirish" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Oxirgi kirish: istalgan</SelectItem>
            <SelectItem value="7d">So&apos;nggi 7 kun</SelectItem>
            <SelectItem value="30d">So&apos;nggi 30 kun</SelectItem>
            <SelectItem value="90d">So&apos;nggi 90 kun</SelectItem>
            <SelectItem value="inactive_90d">90+ kun faol emas</SelectItem>
            <SelectItem value="never">Hech kirmagan</SelectItem>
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
          <SelectTrigger className="w-48 bg-card" aria-label="Saralash">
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
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() =>
              navigate({
                search: (prev: Record<string, unknown>) => ({
                  reg_range: prev.reg_range,
                  reg_from: prev.reg_from,
                  reg_to: prev.reg_to,
                  ordering: prev.ordering,
                  page: 1,
                }),
              })
            }
            className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Filtrlarni tozalash
          </button>
        ) : null}
      </FilterToolbar>

      <div className="bg-card rounded-2xl border border-border shadow-card overflow-hidden">
        {usersQ.isLoading ? (
          <TableSkeleton rows={8} cols={9} />
        ) : usersQ.isError ? (
          <EmptyState
            title="Mijozlarni yuklab bo'lmadi"
            description={(usersQ.error as Error).message}
          />
        ) : !data || data.results.length === 0 ? (
          <EmptyState
            title="Mijozlar topilmadi"
            description="Filterlarni o'zgartirib qayta urinib ko'ring."
          />
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-border px-6 py-3 text-xs text-muted-foreground">
              <span>
                <span className="font-medium tabular-nums text-foreground">
                  {data.count.toLocaleString("ru-RU")}
                </span>{" "}
                ta mijoz
              </span>
              {usersQ.isFetching ? <span>Yangilanmoqda…</span> : null}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-6 py-3 font-medium">ID / Mijoz</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Telefon</th>
                    <th className="px-4 py-3 font-medium">Ro&apos;yxat usuli</th>
                    <th className="px-4 py-3 font-medium">Bog&apos;langan usullar</th>
                    <th className="px-4 py-3 font-medium">Hudud</th>
                    <th className="px-4 py-3 font-medium text-right">Bronlar</th>
                    <th className="px-4 py-3 font-medium">Ro&apos;yxat sanasi</th>
                    <th className="px-4 py-3 font-medium">Oxirgi kirish</th>
                    <th className="px-4 py-3 font-medium">Holat</th>
                    <th className="px-4 py-3 font-medium">
                      <span className="sr-only">Amallar</span>
                    </th>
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
                              loading="lazy"
                              className="size-9 rounded-full object-cover border border-border"
                            />
                          ) : (
                            <div className="size-9 rounded-full bg-muted text-xs font-semibold flex items-center justify-center text-muted-foreground">
                              {u.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              to="/admin/users/$userId"
                              params={{ userId: u.id }}
                              className="block max-w-[200px] truncate font-medium text-foreground hover:underline"
                            >
                              {u.name}
                            </Link>
                            <div className="text-xs text-muted-foreground font-mono">#{u.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="max-w-[220px] truncate text-foreground">
                          {u.displayEmail || "—"}
                        </div>
                        {u.displayEmail ? (
                          <div className="text-[10px] uppercase font-bold tracking-wide text-muted-foreground">
                            {u.emailVerified ? "Tasdiqlangan" : "Tasdiqlanmagan"}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-foreground tabular-nums">
                        {u.phone}
                      </td>
                      <td className="px-4 py-4">
                        <RegistrationMethodBadge
                          method={u.registrationMethod}
                          source={u.registrationMethodSource}
                        />
                      </td>
                      <td className="px-4 py-4">
                        <AuthMethodChips methods={u.authMethods} />
                      </td>
                      <td className="px-4 py-4 text-foreground">
                        {u.regionLabel || uzRegionLabel(u.region)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-foreground">
                        {u.bookings_count}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-muted-foreground tabular-nums text-xs">
                        {format(new Date(u.created_at), "dd MMM yyyy")}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-muted-foreground tabular-nums text-xs">
                        {u.lastLogin
                          ? format(new Date(u.lastLogin), "dd MMM yyyy HH:mm")
                          : "Kirish yo‘q"}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <Switch
                            checked={u.is_active}
                            aria-label={u.is_active ? "Bloklash" : "Faollashtirish"}
                            onCheckedChange={(v) =>
                              patchUser.mutate({ id: u.id, body: { is_active: v } })
                            }
                          />
                          <StatusBadge status={u.is_active ? "active" : "inactive"} />
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <Link
                          to="/admin/users/$userId"
                          params={{ userId: u.id }}
                          className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                          Ochish
                          <ChevronRight className="size-3.5" />
                        </Link>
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
