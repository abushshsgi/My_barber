import type { AdminSectionTab } from "@/components/admin/AdminSectionLayout";
import { AdminSectionTabNav } from "@/components/admin/AdminSectionLayout";

export const MORPH_AI_SECTION_TABS: AdminSectionTab[] = [
  { to: "/admin/morph-ai" as const, label: "Analytics", exact: true },
  { to: "/admin/morph-ai/studio" as const, label: "Studio" },
  { to: "/admin/morph-ai/chat" as const, label: "Chat" },
  { to: "/admin/morph-ai/support" as const, label: "Yordam" },
  {
    to: "/admin/morph-ai/list/$kind" as const,
    params: { kind: "generations" as const },
    label: "Faoliyat",
    matchPrefix: "/admin/morph-ai/list/generations",
  },
  {
    to: "/admin/morph-ai/list/$kind" as const,
    params: { kind: "spenders" as const },
    label: "Userlar",
    matchPrefix: "/admin/morph-ai/list/spenders",
  },
  { to: "/admin/morph-ai/catalog" as const, label: "Katalog" },
  { to: "/admin/morph-ai/errors" as const, label: "Xatolar" },
  { to: "/admin/morph-ai/limits" as const, label: "Limitlar" },
  { to: "/admin/morph-ai/free-trial" as const, label: "Bepul try-on" },
  { to: "/admin/morph-ai/queue" as const, label: "Navbat" },
  { to: "/admin/morph-ai/budget" as const, label: "Byudjet" },
  { to: "/admin/morph-ai/popularity" as const, label: "Uslublar" },
  { to: "/admin/morph-ai/conversion" as const, label: "Konversiya" },
  { to: "/admin/morph-ai/gallery" as const, label: "Gallery" },
  { to: "/admin/morph-ai/settings" as const, label: "Sozlamalar" },
];

const TABS = MORPH_AI_SECTION_TABS;

export function MorphAiSubNav() {
  return <AdminSectionTabNav tabs={TABS} />;
}
