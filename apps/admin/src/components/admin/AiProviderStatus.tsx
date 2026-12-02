import { Badge } from "@/components/ui/badge";
import type { AiControlOverview } from "@/lib/admin-api";
import { cn } from "@/lib/utils";
import { Brain, ImageIcon } from "lucide-react";

export function AiProviderStatusPanel({ data }: { data: AiControlOverview }) {
  const providers = data.providers;
  if (!providers) {
    return (
      <p className="text-sm text-muted-foreground">
        Provider holati API dan kelmadi — backend yangilanganligini tekshiring.
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <ProviderCard
        name="Gemini"
        icon={Brain}
        configured={providers.gemini.configured}
        lines={[
          providers.gemini.chat_model ? `Chat: ${providers.gemini.chat_model}` : "Chat model: env",
          providers.gemini.content_model ? `Content: ${providers.gemini.content_model}` : "Content: env",
        ]}
      />
      <ProviderCard
        name="Runware"
        icon={ImageIcon}
        configured={providers.runware.configured}
        lines={[
          providers.runware.tryon_model ? `Try-on: ${providers.runware.tryon_model}` : "Try-on model: default",
        ]}
      />
    </div>
  );
}

function ProviderCard({
  name,
  icon: Icon,
  configured,
  lines,
}: {
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  configured: boolean;
  lines: string[];
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-4 flex gap-3",
        configured ? "border-border bg-card" : "border-warning/40 bg-warning/5",
      )}
    >
      <div className="size-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
        <Icon className="size-5 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-foreground">{name}</span>
          <Badge variant={configured ? "default" : "secondary"}>
            {configured ? "Ulangan (kalit mavjud)" : "Kalit yo'q — EC"}
          </Badge>
        </div>
        <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground font-mono">
          {lines.map((line) => (
            <li key={line} className="truncate">
              {line}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}