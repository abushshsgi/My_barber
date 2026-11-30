type Props = { name?: string; reducedMotion?: boolean };

const ICONS: Record<string, string> = {
  sparkles: "✦",
  calendar: "📅",
  compass: "◎",
  wallet: "◈",
  key: "⎆",
  user: "◉",
  settings: "⚙",
  scan: "▣",
  flask: "⧉",
  store: "⌂",
  scissors: "✂",
  shield: "⛨",
  "file-text": "¶",
  droplet: "💧",
  cpu: "◇",
  bell: "🔔",
  repeat: "↻",
  heart: "♥",
  map: "⊕",
  "life-buoy": "◎",
  book: "📖",
  "book-open": "📘",
  info: "ℹ",
  check: "✓",
  default: "•",
};

export function AnimatedIllustration({ name, reducedMotion }: Props) {
  const key = (name || "default").replace(/^anim-/, "");
  const glyph = ICONS[key] || ICONS.default;
  return (
    <div className={reducedMotion ? "ig-illus" : "ig-illus ig-illus-animate"} aria-hidden>
      <span className="ig-illus-glyph">{glyph}</span>
    </div>
  );
}