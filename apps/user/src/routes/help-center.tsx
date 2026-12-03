import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { HelpCenter } from "@mybarber/interactive-guides";
import { API_BASE } from "@/lib/api/client";
import { resolveFetchBase } from "@/lib/api/base-url";
import { PageHeader } from "@/components/PageHeader";

export const Route = createFileRoute("/help-center")({
  head: () => ({
    meta: [
      { title: "Yordam markazi — mysaloon.uz" },
      { name: "description", content: "MySaloon interaktiv qo'llanmalar va yordam markazi." },
    ],
  }),
  component: HelpCenterPage,
});

function HelpCenterPage() {
  const { t, i18n } = useTranslation();
  const locale = (i18n.language?.slice(0, 2) || "uz") as "uz" | "ru" | "en";
  const apiBase = `${resolveFetchBase(API_BASE)}/api/v1`;

  return (
    <div className="min-h-screen bg-background pb-24">
      <PageHeader
        title={t("guides.helpCenterTitle", { defaultValue: "Yordam markazi" })}
        showBack
        sticky
        backFallback="/"
      />
      <HelpCenter
        apiBase={apiBase}
        audience="user"
        locale={locale}
        title={t("guides.helpCenterTitle", { defaultValue: "Yordam markazi" })}
      />
      <p className="px-4 text-center text-sm text-muted-foreground">
        <Link to="/support" className="underline">
          {t("guides.supportLink", { defaultValue: "Support bilan bog'lanish" })}
        </Link>
      </p>
    </div>
  );
}
