import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Calendar,
  FileText,
  Globe,
  Home,
  Image,
  Languages,
  LayoutDashboard,
  LineChart,
  Megaphone,
  Menu,
  Palette,
  Settings,
  Sparkles,
  TrendingUp,
  Users,
  Wand2,
  Mail,
  ListOrdered,
} from "lucide-react";
import { useState } from "react";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AdminSectionFrame } from "@/components/admin/AdminSectionLayout";

type NavItem = {
  to: string;
  label: string;
  labelRu?: string;
  labelEn?: string;
  icon: LucideIcon;
  exact?: boolean;
};

type NavGroup = {
  id: string;
  title: string;
  titleRu?: string;
  titleEn?: string;
  items: NavItem[];
};

const GROUPS: NavGroup[] = [
  {
    id: "overview",
    title: "Boshqaruv",
    titleRu: "Управление",
    titleEn: "Overview",
    items: [{ to: "/admin/content", label: "Umumiy", labelRu: "Обзор", labelEn: "Dashboard", icon: LayoutDashboard, exact: true }],
  },
  {
    id: "ai",
    title: "AI va kreativ",
    titleRu: "AI и креатив",
    titleEn: "AI & creative",
    items: [
      { to: "/admin/content/ai-writer", label: "AI yozuvchi", labelRu: "AI Writer", labelEn: "AI Writer", icon: Wand2 },
      { to: "/admin/content/social", label: "Social Studio", icon: Megaphone },
      { to: "/admin/content/creative", label: "Creative Studio", icon: Sparkles },
      { to: "/admin/content/ai-jobs", label: "AI navbat", labelRu: "AI задачи", labelEn: "AI jobs", icon: ListOrdered },
      { to: "/admin/content/settings", label: "AI sozlama", labelRu: "Настройки AI", labelEn: "AI settings", icon: Settings },
    ],
  },
  {
    id: "editorial",
    title: "Muharrirlik",
    titleRu: "Редакция",
    titleEn: "Editorial",
    items: [
      { to: "/admin/content/articles", label: "Kutubxona", labelRu: "Статьи", labelEn: "Library", icon: FileText },
      { to: "/admin/content/calendar", label: "Kalendar", labelRu: "Календарь", labelEn: "Calendar", icon: Calendar },
      { to: "/admin/content/translations", label: "Tarjimalar", labelRu: "Переводы", labelEn: "Translations", icon: Languages },
      { to: "/admin/content/newsletter", label: "Newsletter", icon: Mail },
    ],
  },
  {
    id: "brand",
    title: "Brend va media",
    titleRu: "Бренд и медиа",
    titleEn: "Brand & media",
    items: [
      { to: "/admin/content/brand", label: "Brend", labelRu: "Бренд", labelEn: "Brand", icon: Palette },
      { to: "/admin/content/media", label: "Media", icon: Image },
      { to: "/admin/content/homepage", label: "Bosh sahifa", labelRu: "Главная", labelEn: "Homepage", icon: Home },
      { to: "/admin/content/authors", label: "Mualliflar", labelRu: "Авторы", labelEn: "Authors", icon: Users },
    ],
  },
  {
    id: "growth",
    title: "SEO va o'sish",
    titleRu: "SEO и рост",
    titleEn: "SEO & growth",
    items: [
      { to: "/admin/content/seo-analytics", label: "SEO analitika", labelRu: "SEO аналитика", labelEn: "SEO analytics", icon: LineChart },
      { to: "/admin/content/growth", label: "Growth", icon: TrendingUp },
    ],
  },
  {
    id: "academy",
    title: "Academy",
    items: [
      { to: "/admin/academy", label: "Academy", icon: BookOpen, exact: true },
      { to: "/admin/academy/guides", label: "Qo'llanmalar", labelRu: "Гайды", labelEn: "Guides", icon: FileText },
    ],
  },
];

function navActive(pathname: string, item: NavItem): boolean {
  if (item.exact) {
    return pathname === item.to || pathname === `${item.to}/`;
  }
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function findCurrentLabel(pathname: string): string {
  for (const group of GROUPS) {
    for (const item of group.items) {
      if (navActive(pathname, item)) return item.label;
    }
  }
  return "Content Studio";
}

function StudioNav({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="space-y-6" aria-label="Content Studio">
      {GROUPS.map((group) => (
        <div key={group.id}>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = navActive(pathname, item);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary/10 text-primary ring-1 ring-primary/20"
                        : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0 opacity-80" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function ContentStudioShell() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const sectionLabel = findCurrentLabel(pathname);

  return (
    <AdminSectionFrame width="full" className="max-w-[1600px]">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Mysaloon Admin</p>
          <h1 className="font-heading mt-1 text-3xl font-semibold tracking-tight text-foreground">Content Studio</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            AI tahrir, tarjima, SEO, nashr va media — tasdiqlanmagan o&apos;zgarishlar avtomatik nashr qilinmaydi.
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Globe className="size-3.5" />
            <span>Content Studio</span>
            <span className="text-muted-foreground/50">/</span>
            <span className="font-medium text-foreground">{sectionLabel}</span>
          </p>
        </div>
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="lg:hidden">
              <Menu className="mr-2 size-4" />
              Bo&apos;limlar
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(100vw-2rem,320px)] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Content Studio</SheetTitle>
            </SheetHeader>
            <div className="mt-6">
              <StudioNav pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
      </header>

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-16 rounded-2xl border border-border bg-card/50 p-3 shadow-card">
            <StudioNav pathname={pathname} />
          </div>
        </aside>
        <main className="min-w-0 space-y-6">
          <Outlet />
        </main>
      </div>
    </AdminSectionFrame>
  );
}