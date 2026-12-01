from __future__ import annotations

import re

_REDACT_PATTERNS = (
    (re.compile(r"(?i)(api[_-]?key|authorization)\s*[:=]\s*\S+"), r"\1=[REDACTED]"),
    (re.compile(r"(?i)key=[A-Za-z0-9_-]{16,}"), "key=[REDACTED]"),
    (re.compile(r"data:image/[a-z+]+;base64,[A-Za-z0-9+/=]{80,}"), "data:image/[REDACTED]"),
    (re.compile(r"\b[A-Za-z0-9_-]{32,}\b"), lambda m: (m.group(0)[:8] + "…[REDACTED]") if len(m.group(0)) > 48 else m.group(0)),
)


def redact_text(text: str, *, limit: int = 2000) -> str:
    out = (text or "")[:limit]
    for pattern, repl in _REDACT_PATTERNS:
        if callable(repl):
            out = pattern.sub(repl, out)
        else:
            out = pattern.sub(repl, out)
    return out