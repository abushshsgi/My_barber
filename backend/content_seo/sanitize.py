import re

_SCRIPT_RE = re.compile(r"<\s*script\b", re.IGNORECASE)
_EVENT_HANDLER_RE = re.compile(r"\bon\w+\s*=", re.IGNORECASE)
_JAVASCRIPT_URL_RE = re.compile(r"javascript\s*:", re.IGNORECASE)


def sanitize_article_markdown(text: str) -> str:
    """Strip obvious XSS vectors from stored markdown (defense in depth)."""
    if not text:
        return ""
    out = _SCRIPT_RE.sub("", text)
    out = _EVENT_HANDLER_RE.sub("data-blocked=", out)
    out = _JAVASCRIPT_URL_RE.sub("", out)
    return out