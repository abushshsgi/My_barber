import { useEffect, useState } from "react";
import { fetchHelpCenter } from "./api";
import type { GuideLocale, GuideSummary } from "./types";
import { useGuideEngine } from "./GuideProvider";

type Props = {
  apiBase: string;
  audience: string;
  locale: GuideLocale;
  title?: string;
};

export function HelpCenter({ apiBase, audience, locale, title = "Help Center" }: Props) {
  const { startGuide } = useGuideEngine();
  const [categories, setCategories] = useState<{ id: string; guides: GuideSummary[] }[]>([]);

  useEffect(() => {
    fetchHelpCenter(apiBase, { audience, locale })
      .then((data) => setCategories(data.categories))
      .catch(() => setCategories([]));
  }, [apiBase, audience, locale]);

  return (
    <div className="ig-help">
      <h1 className="ig-help-title">{title}</h1>
      {categories.map((cat) => (
        <section key={cat.id} className="ig-help-section">
          <h2 className="ig-help-category">{cat.id}</h2>
          <ul className="ig-help-list">
            {cat.guides.map((g) => (
              <li key={g.stable_id}>
                <button type="button" className="ig-help-link" onClick={() => void startGuide(g.stable_id)}>
                  <span className="ig-help-link-title">{g.title}</span>
                  <span className="ig-help-link-desc">{g.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}