import { PauseCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
};

/** Backend PAYME_ENABLED=false bo'lganda to'lash tugmasi o'rniga chiqadi. */
export function PaymentsPausedNotice({ className }: Props) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className={cn("flex items-start gap-2.5 rounded-2xl bg-muted px-3.5 py-3", className)}
    >
      <PauseCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-sm font-extrabold">
          {t("subscriptions.paymentsPausedTitle", {
            defaultValue: "Onlayn to'lov vaqtincha to'xtatilgan",
          })}
        </p>
        <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">
          {t("subscriptions.paymentsPausedBody", {
            defaultValue:
              "Hozircha obunani sotib olib bo'lmaydi. Joriy obunangiz, hamyon va to'lovlar tarixi o'zgarmaydi.",
          })}
        </p>
      </div>
    </div>
  );
}
