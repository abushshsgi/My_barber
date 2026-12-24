import { useEffect, useMemo, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarClock,
  Map as MapIcon,
  Building2,
  Scissors,
  Users,
  Star,
  Tag,
  BarChart3,
  TrendingUp,
  Wallet,
  Clock,
  CreditCard,
  Snowflake,
  LifeBuoy,
  Megaphone,
  ShieldCheck,
  UserCog,
  History,
  Search,
  Command as CommandIcon,
  LogOut,
  ChevronRight,
  Menu,
  Sparkles,
  Radio,
  Repeat,
  Fingerprint,
  Gift,
  ArrowLeftRight,
  Banknote,
  QrCode,
  Hash,
  UserPlus,
  Ticket,
  ImagePlus,
  MessageCircle,
  FlaskConical,
  Droplets,
  CloudSun,
  Database,
  Filter,
  Route,
  Activity,
  Share2,
  Package,
  FileText,
  Languages,
  Calendar,
  LineChart,
  BookOpen,
  ListOrdered,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MysaloonLogo } from "@/components/brand/MysaloonLogo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { AdminPaymentAlerts } from "@/components/admin/AdminPaymentAlerts";
import { fetchAdminProfile } from "@/lib/admin-api";
import { clearAdminTokens } from "@/lib/api";

// ============= Sections =============
type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};
type Section = {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
  matchPrefixes: string[];
};

const SECTIONS: Section[] = [
  {
    key: "ops",
    label: "Operatsiyalar",
    icon: LayoutDashboard,
    matchPrefixes: ["/admin", "/admin/bookings", "/admin/map"],
    items: [
      { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin/bookings", label: "Bronlar", icon: CalendarClock },
      { to: "/admin/map", label: "Xarita", icon: MapIcon },
    ],
  },
  {
    key: "aylanma",
    label: "Aylanma",
    icon: ArrowLeftRight,
    matchPrefixes: ["/admin/aylanma", "/admin/statistics/wallet"],
    items: [
      { to: "/admin/aylanma", label: "Umumiy aylanma", icon: ArrowLeftRight },
      { to: "/admin/statistics/wallet", label: "Hamyon oqimi", icon: Wallet },
    ],
  },
  {
    key: "accounts",
    label: "Hisob raqam",
    icon: Hash,
    matchPrefixes: ["/admin/hisob-raqam", "/admin/payouts", "/admin/finance/qr-payments"],
    items: [
      { to: "/admin/hisob-raqam", label: "Sartarosh hisoblari", icon: Hash },
      { to: "/admin/payouts", label: "Payouts", icon: Banknote },
      { to: "/admin/finance/qr-payments", label: "QR to'lovlar", icon: QrCode },
    ],
  },
  {
    key: "gifts",
    label: "Sovg'a kartalar",
    icon: Gift,
    matchPrefixes: ["/admin/finance/gifts", "/admin/finance/gift-designs"],
    items: [
      { to: "/admin/finance/gifts", label: "Sovg'a oqimi", icon: Gift },
      { to: "/admin/finance/gift-designs", label: "Dizaynlar", icon: Sparkles },
      { to: "/admin/statistics/wallet", label: "Hamyon nazorati", icon: ShieldCheck },
    ],
  },
  {
    key: "ledger",
    label: "Ledger nazorat",
    icon: Fingerprint,
    matchPrefixes: ["/admin/ledger", "/admin/baza"],
    items: [
      { to: "/admin/baza", label: "Baza", icon: Database },
      { to: "/admin/ledger", label: "ID / Hash qidiruv", icon: Fingerprint },
      { to: "/admin/statistics/wallet", label: "Hamyon oqimi", icon: Wallet },
      { to: "/admin/audit", label: "Audit log", icon: History },
    ],
  },
  {
    key: "analytics",
    label: "Analitika",
    icon: Activity,
    matchPrefixes: ["/admin/analytics"],
    items: [
      { to: "/admin/analytics", label: "Umumiy", icon: BarChart3 },
      { to: "/admin/analytics/visitors", label: "Tashriflar", icon: Users },
      { to: "/admin/analytics/funnel", label: "Sotuv voronkasi", icon: Filter },
      { to: "/admin/analytics/payments", label: "To'lovlar", icon: CreditCard },
      { to: "/admin/analytics/revenue", label: "Daromad", icon: Banknote },
      { to: "/admin/analytics/users", label: "Foydalanuvchi yo'li", icon: Route },
      { to: "/admin/analytics/ai", label: "AI analitika", icon: Sparkles },
      { to: "/admin/analytics/sources", label: "Trafik manbalari", icon: Share2 },
      { to: "/admin/analytics/realtime", label: "Jonli", icon: Radio },
    ],
  },
  {
    key: "statistics",
    label: "Statistika",
    icon: BarChart3,
    matchPrefixes: ["/admin/statistics"],
    items: [
      { to: "/admin/statistics/live", label: "Real vaqt", icon: Radio },
      { to: "/admin/statistics/referral-tryon", label: "Do'stlar", icon: Ticket },
      { to: "/admin/statistics", label: "Umumiy", icon: BarChart3 },
      { to: "/admin/statistics/revenue", label: "Daromad", icon: Banknote },
      { to: "/admin/statistics/barbers", label: "Sartaroshlar", icon: Scissors },
      { to: "/admin/statistics/users", label: "Mijozlar", icon: Users },
      { to: "/admin/statistics/subscriptions", label: "Obunalar", icon: Repeat },
      { to: "/admin/statistics/customer-invites", label: "Chaqirishlar", icon: UserPlus },
      { to: "/admin/statistics/salons", label: "Salonlar", icon: Building2 },
      { to: "/admin/statistics/bookings", label: "Bronlar", icon: CalendarClock },
    ],
  },
  {
    key: "content",
    label: "Content Studio",
    icon: FileText,
    matchPrefixes: ["/admin/content", "/admin/academy"],
    items: [
      { to: "/admin/content", label: "Umumiy", icon: LayoutDashboard },
      { to: "/admin/content/ai-writer", label: "AI yozuvchi", icon: Sparkles },
      { to: "/admin/content/articles", label: "Maqolalar", icon: FileText },
      { to: "/admin/content/social", label: "Social Studio", icon: Megaphone },
      { to: "/admin/content/creative", label: "Creative", icon: ImagePlus },
      { to: "/admin/content/brand", label: "Brend", icon: Tag },
      { to: "/admin/content/media", label: "Media", icon: ImagePlus },
      { to: "/admin/content/calendar", label: "Kalendar", icon: Calendar },
      { to: "/admin/content/translations", label: "Tarjimalar", icon: Languages },
      { to: "/admin/content/seo-analytics", label: "SEO analitika", icon: LineChart },
      { to: "/admin/content/growth", label: "Growth", icon: TrendingUp },
      { to: "/admin/content/ai-jobs", label: "AI navbat", icon: ListOrdered },
      { to: "/admin/content/settings", label: "Content sozlama", icon: UserCog },
      { to: "/admin/academy", label: "Admin Academy", icon: BookOpen },
      { to: "/admin/academy/guides", label: "Guide boshqaruvi", icon: ListOrdered },
      { to: "/admin/academy/guides/editor", label: "Guide editor", icon: FileText },
    ],
  },
  {
    key: "morph",
    label: "Morf AI",
    icon: Sparkles,
    matchPrefixes: ["/admin/morph-ai", "/admin/ai-control"],
    items: [
      { to: "/admin/ai-control", label: "AI Control", icon: Sparkles },
      { to: "/admin/morph-ai", label: "Analytics", icon: Sparkles },
      { to: "/admin/morph-ai/studio", label: "Studio", icon: ImagePlus },
      { to: "/admin/morph-ai/chat", label: "Chat", icon: MessageCircle },
      { to: "/admin/morph-ai/support", label: "Yordam", icon: LifeBuoy },
      { to: "/admin/morph-ai/catalog", label: "Katalog", icon: Tag },
      { to: "/admin/morph-ai/errors", label: "Xatolar", icon: ShieldCheck },
      { to: "/admin/morph-ai/limits", label: "Limitlar", icon: Users },
      { to: "/admin/morph-ai/free-trial", label: "Bepul try-on", icon: Gift },
      { to: "/admin/morph-ai/queue", label: "Navbat", icon: Radio },
      { to: "/admin/morph-ai/budget", label: "Byudjet", icon: Wallet },
      { to: "/admin/morph-ai/popularity", label: "Uslublar", icon: Star },
      { to: "/admin/morph-ai/conversion", label: "Konversiya", icon: TrendingUp },
      { to: "/admin/morph-ai/gallery", label: "Gallery", icon: Search },
      { to: "/admin/morph-ai/settings", label: "Sozlamalar", icon: UserCog },
    ],
  },
  {
    key: "parvarish",
    label: "Parvarish",
    icon: Droplets,
    matchPrefixes: ["/admin/parvarish"],
    items: [
      { to: "/admin/parvarish", label: "Umumiy", icon: LayoutDashboard },
      { to: "/admin/parvarish/catalog", label: "HA katalog", icon: Package },
      { to: "/admin/parvarish/ingredients", label: "Ingredientlar", icon: FlaskConical },
      { to: "/admin/parvarish/unknown-ingredients", label: "Noma'lum", icon: Search },
      { to: "/admin/parvarish/operations", label: "AI ops", icon: Sparkles },
      { to: "/admin/parvarish/tarkib", label: "Tarkib", icon: FlaskConical },
      { to: "/admin/parvarish/ob-havo", label: "Ob-havo", icon: CloudSun },
      { to: "/admin/parvarish/profiles", label: "Soch tahlili", icon: Users },
      { to: "/admin/parvarish/likes", label: "Likes", icon: Star },
    ],
  },
  {
    key: "agents",
    label: "Agentlar",
    icon: UserCog,
    // Agent statistikasi ham shu bo'limda (Statistika tablarida emas)
    matchPrefixes: ["/admin/agents", "/admin/statistics/agents"],
    items: [
      { to: "/admin/agents", label: "Umumiy", icon: LayoutDashboard },
      { to: "/admin/agents/team", label: "Jamoa", icon: Users },
      { to: "/admin/agents/salons", label: "Salonlar", icon: Building2 },
      { to: "/admin/agents/aylanma", label: "Aylanma", icon: ArrowLeftRight },
      { to: "/admin/agents/payouts", label: "Payout", icon: Banknote },
      { to: "/admin/statistics/agents", label: "Statistika", icon: BarChart3 },
    ],
  },
  {
    key: "network",
    label: "Tarmoq",
    icon: Building2,
    matchPrefixes: ["/admin/salons", "/admin/barbers", "/admin/users", "/admin/reviews"],
    items: [
      { to: "/admin/salons", label: "Salonlar", icon: Building2 },
      { to: "/admin/barbers", label: "Sartaroshlar", icon: Scissors },
      { to: "/admin/reviews", label: "Sharhlar", icon: Star },
      { to: "/admin/users", label: "Mijozlar", icon: Users },
    ],
  },
  {
    key: "catalog",
    label: "Katalog",
    icon: Tag,
    matchPrefixes: ["/admin/services", "/admin/categories"],
    items: [
      { to: "/admin/services", label: "Xizmatlar", icon: Tag },
      { to: "/admin/categories", label: "Kategoriyalar", icon: Tag },
      { to: "/admin/services/analytics", label: "Xizmat statistikasi", icon: BarChart3 },
    ],
  },
  {
    key: "finance",
    label: "Moliya",
    icon: Wallet,
    matchPrefixes: ["/admin/finance", "/admin/subscriptions"],
    items: [
      { to: "/admin/finance", label: "Platforma daromadi", icon: TrendingUp },
      { to: "/admin/subscriptions", label: "B2C Obunalar", icon: Repeat },
      { to: "/admin/finance/payme", label: "Payme to'lovlar", icon: CreditCard },
      { to: "/admin/finance/deposits", label: "Karta to'ldirish", icon: CreditCard },
      { to: "/admin/finance/deposits-stats", label: "To'ldirish statistikasi", icon: BarChart3 },
      { to: "/admin/finance/deposits-overdue", label: "Kechikkan cheklar", icon: Clock },
      { to: "/admin/finance/frozen", label: "Muzlatilgan kartalar", icon: Snowflake },
      { to: "/admin/finance/promotions", label: "TOP reklamalar", icon: Megaphone },
    ],
  },
  {
    key: "support",
    label: "Yordam",
    icon: LifeBuoy,
    matchPrefixes: ["/admin/support", "/admin/broadcast"],
    items: [
      { to: "/admin/support", label: "Murojaatlar", icon: LifeBuoy },
      { to: "/admin/broadcast", label: "Xabarnoma", icon: Megaphone },
    ],
  },
  {
    key: "settings",
    label: "Sozlamalar",
    icon: ShieldCheck,
    matchPrefixes: ["/admin/audit", "/admin/admins", "/admin/profile"],
    items: [
      { to: "/admin/audit", label: "Audit log", icon: History },
      { to: "/admin/admins", label: "Adminlar", icon: ShieldCheck },
      { to: "/admin/profile", label: "Profil", icon: UserCog },
    ],
  },
];

function findActiveSection(pathname: string): Section {
  // exact dashboard
  if (pathname === "/admin") return SECTIONS[0];
  // longest match
  let best: { sec: Section; len: number } | null = null;
  for (const sec of SECTIONS) {
    for (const p of sec.matchPrefixes) {
      if (p === "/admin") continue;
      if (pathname === p || pathname.startsWith(p + "/")) {
        if (!best || p.length > best.len) best = { sec, len: p.length };
      }
    }
  }
  return best?.sec ?? SECTIONS[0];
}

function findActiveNavItem(items: NavItem[], pathname: string): NavItem {
  let best: NavItem | null = null;
  for (const item of items) {
    const matches =
      item.to === "/admin"
        ? pathname === "/admin"
        : pathname === item.to || pathname.startsWith(item.to + "/");
    if (matches && (!best || item.to.length > best.to.length)) {
      best = item;
    }
  }
  return best ?? items[0];
}

// ============= Icon rail =============
function IconRail({
  activeKey,
  onSelect,
}: {
  activeKey: string;
  onSelect?: (sec: Section) => void;
}) {
  return (
    <aside
      aria-label="Bo'limlar"
      className="hidden lg:flex w-14 shrink-0 flex-col items-center bg-sidebar border-r border-sidebar-border py-3 gap-1 overflow-y-auto scrollbar-none"
    >
      <Link to="/admin" className="mb-2 rounded-lg" aria-label="Mysaloon Admin — Dashboard">
        <MysaloonLogo compact />
      </Link>
      {SECTIONS.map((sec) => {
        const Icon = sec.icon;
        const active = sec.key === activeKey;
        return (
          <Link
            key={sec.key}
            to={sec.items[0].to}
            onClick={() => onSelect?.(sec)}
            aria-label={sec.label}
            aria-current={active ? "true" : undefined}
            className={cn(
              "size-9 shrink-0 rounded-lg flex items-center justify-center transition-colors group relative",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-[18px]" />
            <span
              aria-hidden
              className="absolute left-full ml-2 px-2 py-1 rounded-md bg-foreground text-background text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-events-none transition-opacity z-50 shadow-lg"
            >
              {sec.label}
            </span>
          </Link>
        );
      })}
    </aside>
  );
}

// ============= Sub nav =============
function useShellProfile() {
  return useQuery({
    queryKey: ["admin", "profile"],
    queryFn: fetchAdminProfile,
    staleTime: 120_000,
  });
}

function SubNav({ section, onNavigate }: { section: Section; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const activeItem = findActiveNavItem(section.items, pathname);
  const profileQ = useShellProfile();
  const displayName = profileQ.data?.email?.split("@")[0] || "Admin";
  const roleLabel = profileQ.data?.role || "Administrator";
  return (
    <div className="flex flex-col h-full bg-sidebar">
      <div className="h-14 px-4 flex items-center border-b border-sidebar-border">
        <div className="text-sm font-semibold text-sidebar-primary tracking-tight truncate">
          {section.label}
        </div>
      </div>
      <nav aria-label={section.label} className="flex-1 p-2 flex flex-col gap-px overflow-y-auto">
        {section.items.map((item) => {
          const Icon = item.icon;
          const active = item.to === activeItem.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 h-8 px-2.5 rounded-md text-sm transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className={cn("size-4 shrink-0", active ? "opacity-100" : "opacity-70")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-3 border-t border-sidebar-border">
        <Link
          to="/admin/profile"
          onClick={onNavigate}
          className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-sidebar-accent transition-colors"
        >
          <div
            className="size-8 rounded-full ring-1 ring-sidebar-border bg-sidebar-primary text-sidebar-primary-foreground flex items-center justify-center text-xs font-semibold uppercase"
            aria-hidden
          >
            {displayName.slice(0, 2)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-sidebar-primary truncate">{displayName}</div>
            <div className="text-xs text-muted-foreground truncate">{roleLabel}</div>
          </div>
        </Link>
      </div>
    </div>
  );
}

// ============= Topbar =============
function Topbar({
  section,
  onMobileMenu,
  onCommandOpen,
}: {
  section: Section;
  onMobileMenu: () => void;
  onCommandOpen: () => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const profileQ = useShellProfile();
  const email = profileQ.data?.email || "admin@mysaloon.uz";
  const displayName = email.split("@")[0] || "Admin";

  const logout = () => {
    clearAdminTokens();
    toast.success("Chiqildi");
    void navigate({ to: "/auth" });
  };

  const currentItem = findActiveNavItem(section.items, pathname);

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-3 px-3 sm:px-6 bg-card/95 backdrop-blur-sm border-b border-border">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onMobileMenu}
          aria-label="Menyuni ochish"
        >
          <Menu className="size-5" />
        </Button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
          <span className="hidden sm:inline text-muted-foreground whitespace-nowrap">
            {section.label}
          </span>
          <ChevronRight
            aria-hidden
            className="hidden sm:inline size-3.5 shrink-0 text-muted-foreground/50"
          />
          <span aria-current="page" className="font-medium text-foreground truncate">
            {currentItem.label}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onCommandOpen}
          aria-label="Tezkor qidiruv (Ctrl+K)"
          className="hidden md:inline-flex items-center gap-2 h-9 w-56 pl-3 pr-2 rounded-md border border-input bg-background hover:border-foreground/25 transition-colors text-sm text-muted-foreground"
        >
          <Search className="size-3.5" />
          <span className="flex-1 text-left">Tezkor qidiruv</span>
          <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-border bg-card text-[10px] font-mono text-muted-foreground">
            <CommandIcon className="size-2.5" />K
          </kbd>
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={onCommandOpen}
          aria-label="Tezkor qidiruv"
        >
          <Search className="size-4" />
        </Button>

        <AdminPaymentAlerts />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="size-9 rounded-full overflow-hidden ring-1 ring-border bg-muted flex items-center justify-center text-xs font-semibold uppercase text-foreground"
              aria-label="Profil menyu"
            >
              {displayName.slice(0, 2)}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="font-medium">{displayName}</div>
              <div className="text-xs text-muted-foreground font-normal">{email}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate({ to: "/admin/profile" })}>
              <UserCog className="size-4 mr-2" />
              Profil
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate({ to: "/admin/audit" })}>
              <History className="size-4 mr-2" />
              Audit log
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={logout}>
              <LogOut className="size-4 mr-2" />
              Chiqish
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

// ============= Command palette =============
function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const navigate = useNavigate();
  const allRoutes = useMemo(
    () => SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.label }))),
    [],
  );

  const go = (to: string) => {
    onOpenChange(false);
    navigate({ to });
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Sahifa, foydalanuvchi yoki amalni qidiring..." />
      <CommandList>
        <CommandEmpty>Hech narsa topilmadi.</CommandEmpty>
        <CommandGroup heading="Tezkor amallar">
          <CommandItem onSelect={() => go("/admin/broadcast")}>
            <Megaphone className="size-4 mr-2" />
            Yangi xabarnoma yuborish
          </CommandItem>
          <CommandItem onSelect={() => go("/admin/services")}>
            <Sparkles className="size-4 mr-2" />
            Yangi xizmat qo'shish
          </CommandItem>
          <CommandItem onSelect={() => go("/admin/services/analytics")}>
            <BarChart3 className="size-4 mr-2" />
            Service statistikasini ko'rish
          </CommandItem>
          <CommandItem onSelect={() => go("/admin/support")}>
            <LifeBuoy className="size-4 mr-2" />
            Murojaatlarni ko'rish
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        {SECTIONS.map((sec) => (
          <CommandGroup key={sec.key} heading={sec.label}>
            {sec.items.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem key={item.to} onSelect={() => go(item.to)}>
                  <Icon className="size-4 mr-2" />
                  {item.label}
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}

// ============= Shell =============
export function AdminShell() {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const activeSection = findActiveSection(pathname);

  // Cmd+K hotkey
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex h-dvh w-full bg-background text-foreground">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Asosiy kontentga o'tish
      </a>
      <IconRail activeKey={activeSection.key} />

      <aside className="hidden lg:flex w-56 shrink-0 border-r border-sidebar-border bg-sidebar">
        <SubNav section={activeSection} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="p-0 w-[min(320px,88vw)] max-w-none sm:max-w-none bg-sidebar border-sidebar-border flex gap-0"
        >
          <SheetTitle className="sr-only">Admin navigatsiya</SheetTitle>
          <div className="w-14 shrink-0 bg-sidebar border-r border-sidebar-border flex flex-col items-center py-3 gap-1 overflow-y-auto scrollbar-none">
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="mb-2 rounded-lg"
              aria-label="Mysaloon Admin — Dashboard"
            >
              <MysaloonLogo compact />
            </Link>
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = sec.key === activeSection.key;
              return (
                <Link
                  key={sec.key}
                  to={sec.items[0].to}
                  onClick={() => setMobileOpen(false)}
                  aria-label={sec.label}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "size-10 shrink-0 rounded-lg flex items-center justify-center transition-colors",
                    active
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent",
                  )}
                >
                  <Icon className="size-[18px]" />
                </Link>
              );
            })}
          </div>
          <div className="flex-1 min-w-0">
            <SubNav section={activeSection} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          section={activeSection}
          onMobileMenu={() => setMobileOpen(true)}
          onCommandOpen={() => setCmdOpen(true)}
        />
        <main id="admin-main" tabIndex={-1} className="flex-1 overflow-y-auto focus:outline-none">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
