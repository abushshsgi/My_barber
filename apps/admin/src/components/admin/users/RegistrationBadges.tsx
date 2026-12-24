import type { AuthMethod, RegistrationMethod, RegistrationMethodSource } from "@/lib/admin-api";
import { cn } from "@/lib/utils";
import { AUTH_METHOD_META, REGISTRATION_META } from "./registration-meta";

export function RegistrationMethodBadge({
  method,
  source,
  className,
}: {
  method: RegistrationMethod;
  source?: RegistrationMethodSource;
  className?: string;
}) {
  const meta = REGISTRATION_META[method];
  const Icon = meta.icon;
  const inferred = source === "inferred";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium",
        method === "unknown"
          ? "border-dashed border-border text-muted-foreground"
          : "border-border bg-background text-foreground",
        className,
      )}
      title={
        inferred
          ? "Taxminiy: ro'yxat usuli yozib olinmagan, mavjud identifikatorlardan aniqlangan"
          : method === "unknown"
            ? "Tarixiy ma'lumot yo'q yoki bir nechta identifikator — aniq usulni tasdiqlab bo'lmaydi"
            : "Akkaunt yaratilganda yozib olingan"
      }
    >
      <Icon className="size-3.5 shrink-0" />
      {meta.label}
      {inferred ? <span className="text-muted-foreground">*</span> : null}
    </span>
  );
}

export function AuthMethodChips({ methods }: { methods: AuthMethod[] }) {
  if (methods.length === 0) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {methods.map((m) => {
        const meta = AUTH_METHOD_META[m];
        const Icon = meta.icon;
        return (
          <span
            key={m}
            title={meta.label}
            className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
          >
            <Icon className="size-3" />
            {meta.label}
          </span>
        );
      })}
    </div>
  );
}
