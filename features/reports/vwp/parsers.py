"""Messy-string -> typed-value parsers. Every source needs these."""
from __future__ import annotations
import re
from typing import Optional, List

_NUM = re.compile(r"[-+]?\d[\d,]*\.?\d*")
_MULT = {"k": 1e3, "thousand": 1e3, "m": 1e6, "mn": 1e6, "million": 1e6,
         "b": 1e9, "bn": 1e9, "billion": 1e9, "t": 1e12, "trillion": 1e12}


def parse_money(raw, default_unit: float = 1.0) -> Optional[float]:
    """'$3,000,000' -> 3e6 | '$5,000+' -> 5000 | '$2.4M' -> 2.4e6.

    default_unit lets a source declare its native scale, e.g. the unicorn
    file stores '$225' meaning $225B, so it passes default_unit=1e9.
    """
    if raw is None:
        return None
    s = str(raw).strip().lower()
    if not s or s in {"nan", "none", "-", "undisclosed", "undisclosed amount",
                      "unknown", "n/a", "na"}:
        return None
    m = _NUM.search(s)
    if not m:
        return None
    try:
        val = float(m.group(0).replace(",", ""))
    except ValueError:
        return None
    tail = s[m.end():].strip()
    for token, mult in _MULT.items():
        if tail.startswith(token):
            return val * mult
    return val * default_unit


def parse_money_list(raw) -> Optional[float]:
    """Sum a funding-rounds string: '$2800000, $2100000, undisclosed' -> 4.9e6.

    Returns None when no round has a disclosed amount, so 'we know they raised
    but not how much' never becomes a misleading $0.
    """
    if raw is None:
        return None
    parts = [p for p in re.split(r"[,;|]", str(raw)) if p.strip()]
    vals = [v for v in (parse_money(p) for p in parts) if v]
    return float(sum(vals)) if vals else None


def has_funding_signal(raw) -> bool:
    """True if the record shows evidence of ANY raise, disclosed or not."""
    if raw is None:
        return False
    s = str(raw).strip().lower()
    return bool(s) and s not in {"nan", "none", "-", ""}


def parse_year(raw) -> Optional[int]:
    if raw is None:
        return None
    m = re.search(r"(19|20)\d{2}", str(raw))
    if not m:
        return None
    y = int(m.group(0))
    return y if 1900 <= y <= 2030 else None


def parse_yc_batch_year(batch) -> Optional[int]:
    """'S05' -> 2005, 'W21' -> 2021, 'Summer 2011' -> 2011."""
    if batch is None:
        return None
    s = str(batch).strip()
    m = re.fullmatch(r"[SWFswf](\d{2})", s)
    if m:
        yy = int(m.group(1))
        return 2000 + yy if yy <= 40 else 1900 + yy
    return parse_year(s)


def split_list(raw, limit: int = 12) -> List[str]:
    if raw is None or str(raw).strip().lower() in {"nan", "none", ""}:
        return []
    parts = [p.strip() for p in re.split(r"[,;|]", str(raw))]
    out, seen = [], set()
    for p in parts:
        low = p.lower()
        if p and low not in seen and low not in {"nan", "none", "undisclosed"}:
            seen.add(low)
            out.append(p)
    return out[:limit]


US_STATES = {
    "al","ak","az","ar","ca","co","ct","de","fl","ga","hi","id","il","in","ia",
    "ks","ky","la","me","md","ma","mi","mn","ms","mo","mt","ne","nv","nh","nj",
    "nm","ny","nc","nd","oh","ok","or","pa","ri","sc","sd","tn","tx","ut","vt",
    "va","wa","wv","wi","wy","dc",
}
COUNTRY_CANON = {
    "usa": "United States", "us": "United States", "u.s.": "United States",
    "u.s.a.": "United States", "united states of america": "United States",
    "uk": "United Kingdom", "u.k.": "United Kingdom",
    "uae": "United Arab Emirates", "south korea": "South Korea",
    "korea": "South Korea", "prc": "China",
}

# ISO 3166-1 alpha-3 codes.
#
# These matter more than they look. Several v3 sources store the country as a
# bare 3-letter code while the older sources store a full name, so the SAME
# country arrived as two or three separate values: 'United States' (39,465),
# 'USA' (36,216) and 'United States of America' (790) were three distinct
# buckets in a 302-value column. Anything that picks a *most frequent* country
# then splits the real winner's vote three ways and can hand the title to a
# country with a fraction of the records - a comparable set genuinely
# dominated by US companies reported 'CHL' as its primary market. Folding the
# codes into the canonical names is what makes that count mean what it says.
ISO3_COUNTRY = {
    "usa": "United States", "gbr": "United Kingdom", "ind": "India",
    "can": "Canada", "deu": "Germany", "fra": "France", "chn": "China",
    "aus": "Australia", "isr": "Israel", "esp": "Spain", "irl": "Ireland",
    "nld": "Netherlands", "swe": "Sweden", "ita": "Italy", "bra": "Brazil",
    "sgp": "Singapore", "rus": "Russia", "jpn": "Japan", "fin": "Finland",
    "che": "Switzerland", "dnk": "Denmark", "kor": "South Korea",
    "tur": "Turkey", "bel": "Belgium", "hkg": "Hong Kong",
    "arg": "Argentina", "chl": "Chile", "pol": "Poland",
    "zaf": "South Africa", "nor": "Norway", "aut": "Austria",
    "nzl": "New Zealand", "prt": "Portugal", "mex": "Mexico",
    "are": "United Arab Emirates", "ukr": "Ukraine", "rom": "Romania",
    "rou": "Romania", "idn": "Indonesia", "mys": "Malaysia",
    "tha": "Thailand", "phl": "Philippines", "vnm": "Vietnam",
    "egy": "Egypt", "nga": "Nigeria", "ken": "Kenya", "pak": "Pakistan",
    "bgd": "Bangladesh", "lka": "Sri Lanka", "npl": "Nepal",
    "col": "Colombia", "per": "Peru", "ury": "Uruguay", "ecu": "Ecuador",
    "cri": "Costa Rica", "pan": "Panama", "grc": "Greece", "cze": "Czechia",
    "hun": "Hungary", "svk": "Slovakia", "svn": "Slovenia", "hrv": "Croatia",
    "srb": "Serbia", "bgr": "Bulgaria", "ltu": "Lithuania",
    "lva": "Latvia", "est": "Estonia", "isl": "Iceland", "lux": "Luxembourg",
    "mlt": "Malta", "cyp": "Cyprus", "sau": "Saudi Arabia", "qat": "Qatar",
    "kwt": "Kuwait", "bhr": "Bahrain", "omn": "Oman", "jor": "Jordan",
    "lbn": "Lebanon", "mar": "Morocco", "tun": "Tunisia", "dza": "Algeria",
    "gha": "Ghana", "tza": "Tanzania", "uga": "Uganda", "rwa": "Rwanda",
    "twn": "Taiwan", "mac": "Macau", "mng": "Mongolia", "kaz": "Kazakhstan",
    "geo": "Georgia", "arm": "Armenia", "aze": "Azerbaijan", "blr": "Belarus",
    "mda": "Moldova", "alb": "Albania", "bih": "Bosnia and Herzegovina",
    "mkd": "North Macedonia", "ven": "Venezuela", "bol": "Bolivia",
    "pry": "Paraguay", "dom": "Dominican Republic", "gtm": "Guatemala",
    "hnd": "Honduras", "slv": "El Salvador", "nic": "Nicaragua",
    "jam": "Jamaica", "tto": "Trinidad and Tobago", "cub": "Cuba",
    "irn": "Iran", "irq": "Iraq", "syr": "Syria", "yem": "Yemen",
    "afg": "Afghanistan", "mmr": "Myanmar", "khm": "Cambodia",
    "lao": "Laos", "brn": "Brunei", "fji": "Fiji", "png": "Papua New Guinea",
    "eth": "Ethiopia", "sen": "Senegal", "civ": "Ivory Coast",
    "cmr": "Cameroon", "zmb": "Zambia", "zwe": "Zimbabwe", "bwa": "Botswana",
    "nam": "Namibia", "mus": "Mauritius", "mdg": "Madagascar",
}

# Values that carry no country information. Kept out of the counts so a
# placeholder can never win "most frequent country".
COUNTRY_UNKNOWN = {"unspecified", "unknown", "n/a", "na", "none", "nan",
                   "other", "-", "", "worldwide", "global", "remote",
                   "international"}


def normalize_country(raw) -> Optional[str]:
    """Fold ISO alpha-3 codes and name variants onto one canonical name.

    Safe to call on already-canonical values - it is idempotent - so it can be
    applied at read time to data that was built before this existed, without
    a knowledge-base rebuild.
    """
    if raw is None:
        return None
    s = str(raw).strip()
    low = s.lower().strip(". ")
    if not low or low in COUNTRY_UNKNOWN:
        return None
    if low in COUNTRY_CANON:
        return COUNTRY_CANON[low]
    if low in ISO3_COUNTRY:
        return ISO3_COUNTRY[low]
    return s.title() if s.isupper() or s.islower() else s


def canon_country(raw) -> Optional[str]:
    if raw is None or str(raw).strip().lower() in {"nan", "none", ""}:
        return None
    s = str(raw).strip()
    return COUNTRY_CANON.get(s.lower(), s.title() if s.islower() else s)


def parse_location(raw):
    """'Los Altos, CA' -> ('Los Altos','United States').
    'San Francisco - California - USA' -> ('San Francisco','United States').
    """
    if raw is None or str(raw).strip().lower() in {"nan", "none", ""}:
        return None, None
    s = str(raw).strip()
    parts = [p.strip() for p in re.split(r"\s*[-,]\s*", s) if p.strip()]
    if not parts:
        return None, None
    city = parts[0]
    country = None
    if len(parts) >= 2:
        last = parts[-1]
        if last.lower().strip(".") in US_STATES or len(last) == 2 and last.isalpha():
            country = "United States"
        else:
            country = canon_country(last)
    return city, country


def parse_employee_band(raw) -> Optional[int]:
    """'50 - 249' -> 149 (midpoint) | '10,000+' -> 10000."""
    if raw is None:
        return None
    s = str(raw).lower().replace(",", "")
    if "freelance" in s:
        return 1
    nums = [int(n) for n in re.findall(r"\d+", s)]
    if not nums:
        return None
    return sum(nums) // len(nums)
