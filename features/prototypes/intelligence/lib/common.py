"""
Shared primitives for the intelligence pipelines.

Everything here is deterministic: same input bytes -> same ids, same hashes, same
ordering. Pipeline stages are re-runnable and converge rather than append, so a
half-finished run can simply be repeated.
"""

import hashlib
import json
import os
import re
import sqlite3
import unicodedata
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
INTEL_DIR = os.path.dirname(HERE)
ROOT = os.path.dirname(INTEL_DIR)

# Override with VWP_GRAPH_DB when the repo lives on a volume that cannot host a
# SQLite file (network shares, some CI mounts).
DB_PATH = os.environ.get('VWP_GRAPH_DB') or os.path.join(INTEL_DIR, 'db', 'graph.db')
SCHEMA_PATH = os.path.join(INTEL_DIR, 'db', 'schema.sql')
REGISTRY_PATH = os.path.join(INTEL_DIR, 'config', 'sources.registry.json')
ARTIFACT_DIR = os.path.join(INTEL_DIR, 'artifacts')


# ------------------------------------------------------------------ time / ids

def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def stable_hash(value, length=16):
    """Deterministic short id. Sorted keys so dict ordering can never change it."""
    if not isinstance(value, str):
        value = json.dumps(value, sort_keys=True, separators=(',', ':'), default=str)
    return hashlib.sha256(value.encode('utf-8')).hexdigest()[:length]


def file_hash(path, chunk=1 << 20):
    """Content hash. Identifies a dataset by what it contains, not what it is called."""
    digest = hashlib.sha256()
    with open(path, 'rb') as fh:
        while True:
            block = fh.read(chunk)
            if not block:
                break
            digest.update(block)
    return digest.hexdigest()[:32]


# ------------------------------------------------------------- normalisation

LEGAL_SUFFIXES = {
    'inc', 'inc.', 'llc', 'l.l.c', 'ltd', 'ltd.', 'limited', 'corp', 'corp.',
    'corporation', 'co', 'co.', 'company', 'plc', 'gmbh', 'bv', 'nv', 'ag',
    'sa', 'srl', 'spa', 'pty', 'pvt', 'private', 'holdings', 'group',
    'technologies', 'technology', 'labs', 'lab', 'systems', 'solutions',
}

_PUNCT = re.compile(r'[^\w\s]', re.UNICODE)
_WS = re.compile(r'\s+')


def normalize_name(raw):
    """
    Company name -> dedupe key.

    "Wetpaint, Inc." and "wetpaint" collapse to the same key; "Wetpaint Media"
    does not. Legal suffixes are stripped only from the tail, so "Group Nine"
    keeps its leading word.
    """
    if raw is None:
        return ''
    text = unicodedata.normalize('NFKD', str(raw))
    text = ''.join(ch for ch in text if not unicodedata.combining(ch))
    text = _PUNCT.sub(' ', text.lower())
    text = _WS.sub(' ', text).strip()

    parts = text.split(' ')
    while len(parts) > 1 and parts[-1] in LEGAL_SUFFIXES:
        parts.pop()
    return ' '.join(parts)


_SCHEME = re.compile(r'^[a-z][a-z0-9+.-]*://', re.I)


def normalize_domain(raw):
    """URL or host -> registrable-ish domain. Cheap and dependency-free by design."""
    if raw is None:
        return None
    text = str(raw).strip().lower()
    if not text or text in {'nan', 'none', '-'}:
        return None
    text = _SCHEME.sub('', text)
    text = text.split('/')[0].split('?')[0].split('#')[0]
    if text.startswith('www.'):
        text = text[4:]
    if '.' not in text or ' ' in text:
        return None
    return text or None


def clean_text(raw, min_len=0, max_len=4000):
    if raw is None:
        return None
    text = re.sub(r'https?://\S+|www\.\S+', ' ', str(raw))
    text = text.replace('​', ' ')
    text = _WS.sub(' ', text).strip()
    if not text or text.lower() in {'nan', 'none', 'n/a', 'na', '-'}:
        return None
    if len(text) < min_len:
        return None
    return text[:max_len]


def split_tags(raw):
    """Category cells use |, comma, semicolon or JSON arrays depending on source."""
    if raw is None:
        return []
    text = str(raw).strip()
    if not text or text.lower() in {'nan', 'none', 'na'}:
        return []
    if text.startswith('['):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(t).strip() for t in parsed if str(t).strip()]
        except Exception:
            pass
    parts = re.split(r'[|;,]', text)
    return [p.strip() for p in parts if p.strip() and p.strip().lower() != 'nan']


# ---------------------------------------------------------------------- db

def connect(db_path=DB_PATH, init=True):
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    fresh = not os.path.exists(db_path)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')

    # WAL is faster but needs shared memory, which network drives, FUSE mounts and
    # some Docker volumes do not provide. Try it, fall back to the portable journal.
    try:
        conn.execute('PRAGMA journal_mode = WAL').fetchone()
        conn.execute('PRAGMA synchronous = NORMAL')
    except sqlite3.OperationalError:
        conn.execute('PRAGMA journal_mode = DELETE')
    if init and (fresh or _needs_schema(conn)):
        with open(SCHEMA_PATH, encoding='utf-8') as fh:
            conn.executescript(fh.read())
        conn.commit()
    return conn


def _needs_schema(conn):
    row = conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='company'"
    ).fetchone()
    return row is None


class BuildRun:
    """Context manager that records every stage in build_run, success or failure."""

    def __init__(self, conn, stage):
        self.conn = conn
        self.stage = stage
        self.id = None
        self.rows_in = 0
        self.rows_out = 0
        self.detail = {}

    def __enter__(self):
        cur = self.conn.execute(
            'INSERT INTO build_run (stage, started_at, status) VALUES (?, ?, ?)',
            (self.stage, now(), 'running'),
        )
        self.id = cur.lastrowid
        self.conn.commit()
        return self

    def __exit__(self, exc_type, exc, tb):
        status = 'ok' if exc_type is None else 'failed'
        if exc_type is not None:
            self.detail['error'] = f'{exc_type.__name__}: {exc}'
        self.conn.execute(
            'UPDATE build_run SET finished_at = ?, status = ?, rows_in = ?, rows_out = ?, detail_json = ? WHERE id = ?',
            (now(), status, self.rows_in, self.rows_out, json.dumps(self.detail, default=str), self.id),
        )
        self.conn.commit()
        return False


# ------------------------------------------------------------------ registry

def load_registry():
    with open(REGISTRY_PATH, encoding='utf-8') as fh:
        return json.load(fh)


def write_artifact(name, payload):
    os.makedirs(ARTIFACT_DIR, exist_ok=True)
    path = os.path.join(ARTIFACT_DIR, name)
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(payload, fh, separators=(',', ':'))
    return path


def banner(title):
    print(f'\n{title}\n{"-" * len(title)}')


# ------------------------------------------------------------------- reading

# Public startup data is a graveyard of encodings: Crunchbase exports are latin-1,
# Kaggle re-uploads are cp1252, YC scrapes are utf-8. Try in order rather than
# losing a whole file to one bad byte.
ENCODINGS = ('utf-8', 'utf-8-sig', 'latin-1', 'cp1252')


def read_csv(path, **kwargs):
    """pandas.read_csv with encoding fallback. Raises only if every encoding fails."""
    import pandas as pd

    last = None
    for encoding in ENCODINGS:
        try:
            return pd.read_csv(
                path, encoding=encoding, low_memory=False,
                on_bad_lines='skip', **kwargs
            )
        except (UnicodeDecodeError, UnicodeError) as exc:
            last = exc
            continue
    raise last
