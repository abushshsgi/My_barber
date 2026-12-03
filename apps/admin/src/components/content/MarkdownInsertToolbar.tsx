import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function MarkdownInsertToolbar({ onInsert }: { onInsert: (snippet: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => onInsert("## Yangi bo'lim\n\nMatn.")}>
        H2
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => onInsert("### Kichik sarlavha\n\nMatn.")}>
        H3
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => onInsert("> Iqtibos matni")}>
        Quote
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onInsert("| Ustun 1 | Ustun 2 |\n| --- | --- |\n| A | B |")}
      >
        Table
      </Button>
      <Button asChild size="sm" variant="secondary">
        <Link to="/admin/content/media">Media kutubxonasi</Link>
      </Button>
    </div>
  );
}