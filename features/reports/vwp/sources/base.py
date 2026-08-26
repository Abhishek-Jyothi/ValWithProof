from __future__ import annotations
import hashlib
import re
from typing import Optional

_WS = re.compile(r"\s+")
# Literal (not interpreted) escape sequences left behind by a double encode.
_ESCAPE = re.compile(r"\\x[0-9a-fA-F]{2}|\\u[0-9a-fA-F]{4}|\\[trn]")


def clean_text(raw, max_chars: int = 1200) -> Optional[str]:
    if raw is None:
        return None
    s = str(raw)
    if s.strip().lower() in {"nan", "none", ""}:
        return None
    # Both the real control characters and the literal two-character escapes
    # "\r" / "\n", which appear in several exports that were serialized twice.
    s = s.replace("\\r", " ").replace("\\n", " ")
    # Escape sequences that survived a double encode as literal text: a
    # non-breaking space arrives as the eight characters \ x c 2 \ x a 0.
    # These have to go before any number is parsed out of the string, because
    # '\xc2\xa020,00,000' otherwise yields 2 - the digit inside 'xc2' - which
    # is how eight Indian funding rounds ended up recorded as $2.
    s = _ESCAPE.sub(" ", s)
    s = re.sub(r"<[^>]+>", " ", s)          # stray HTML
    s = re.sub(r"https?://\S+", " ", s)     # URLs add noise to embeddings
    s = _WS.sub(" ", s).strip()
    return s[:max_chars] or None


# Characters that are punctuation or invisible noise at the edge of a name.
# Written as a set of real characters, NOT as a string literal: the previous
# version passed "\\u200b" to str.strip, which Python reads as the six
# characters \ u 2 0 0 b rather than as a zero-width space. str.strip treats
# its argument as a SET of characters, so every name ending in u, b, 0 or 2
# was silently truncated - 'Airbnb' became 'Airbn', 'Hulu' became 'Hul',
# 'CircuitHub' became 'CircuitH'. That corrupted the display name, the
# embedded text and the dedup key all at once, which is why the same company
# could appear twice under two spellings.
_NAME_EDGE = " .,-​‎‏﻿\t\"'`"


def clean_name(raw) -> Optional[str]:
    s = clean_text(raw, 120)
    if not s:
        return None
    return s.strip(_NAME_EDGE) or None


def make_id(source: str, name: str, extra: str = "") -> str:
    h = hashlib.md5(f"{source}|{name}|{extra}".encode()).hexdigest()[:10]
    return f"{source}-{h}"


def build_text_blob(*parts) -> Optional[str]:
    """Text that actually gets embedded. Name first so exact-name matches rank."""
    chunks = [str(p).strip() for p in parts if p and str(p).strip().lower() not in {"nan", "none", ""}]
    if not chunks:
        return None
    return _WS.sub(" ", ". ".join(chunks)).strip()[:1500]


def norm_key(name: str) -> str:
    """Dedup key: lowercase alnum, with common suffixes stripped."""
    s = re.sub(r"[^a-z0-9]+", "", str(name).lower())
    for suf in ("inc", "llc", "ltd", "limited", "corp", "corporation", "co",
                "technologies", "technology", "labs", "group", "holdings"):
        if s.endswith(suf) and len(s) > len(suf) + 2:
            s = s[: -len(suf)]
    return s
