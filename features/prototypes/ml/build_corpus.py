"""
Stage 1 of training: eight raw startup datasets -> one clean labeled corpus.

    python3 ml/build_corpus.py --data "/path/to/ValWithProofDataSets"

Writes ml/data/corpus.csv with columns: text, industry, source.

Only datasets that carry BOTH a prose description and a taxonomy column are used.
Funding, valuation, unicorn and layoff files are ignored on purpose: they have no
text to learn from. Descriptions are the input, the dataset's own category column
is the label (see label_map.py for why that separation matters).
"""

import argparse
import os
import re
import sys
import warnings

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from label_map import resolve_label  # noqa: E402

warnings.filterwarnings('ignore')

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, 'data')

# (filename, description columns in priority order, label columns in priority order)
SOURCES = [
    ('companies.csv/companies.csv', ['overview', 'description', 'short_description'], ['category_code', 'tag_list']),
    ('yc_startups_dataset.csv', ['Company Description'], ['Sub-Industry', 'Tags', 'Industry']),
    ('startups.csv', ['extended_description', 'description'], ['industry']),
    ('shark_tank.csv', ['description'], ['category']),
    ('shark_tank_pitches.csv', ['summary'], ['category']),
    ('Y_Combinator_2025.csv', ['company_description'], ['industry_2', 'industry_1_url']),
    ('Indian Startup.csv', ['What it does'], ['Sector']),
    ('Startups1.csv', ['Description'], ['Industries']),
    ('yc_f2024.csv', ['Description'], ['Sector']),
]

MIN_CHARS = 30
MAX_CHARS = 1200
URL_RE = re.compile(r'https?://\S+|www\.\S+')
WS_RE = re.compile(r'\s+')


def clean_text(raw):
    """Strip URLs and collapse whitespace. Casing and punctuation are left to the vectoriser."""
    if raw is None:
        return None
    text = URL_RE.sub(' ', str(raw))
    text = text.replace('​', ' ').replace('&amp;', '&')
    text = WS_RE.sub(' ', text).strip()
    if len(text) < MIN_CHARS:
        return None
    return text[:MAX_CHARS]


def first_present(df, candidates):
    for c in candidates:
        if c in df.columns:
            return c
    return None


def best_text(row_values):
    """Pick the longest usable description across candidate columns for this row.

    Crunchbase splits prose across `overview`, `description` and `short_description`
    and which one is populated varies row by row, so a fixed column priority throws
    away most of the file.
    """
    best = None
    for value in row_values:
        text = clean_text(value)
        if text and (best is None or len(text) > len(best)):
            best = text
    return best


def load_source(root, filename, desc_cols, label_cols):
    path = os.path.join(root, filename)
    if not os.path.exists(path):
        print(f'  skip {filename} (not found)')
        return None
    try:
        df = pd.read_csv(path, low_memory=False, on_bad_lines='skip')
    except Exception as exc:
        print(f'  skip {filename} ({exc})')
        return None

    df.columns = [str(c).strip() for c in df.columns]
    dcols = [c for c in desc_cols if c in df.columns]
    lcol = first_present(df, label_cols)
    if not dcols or not lcol:
        print(f'  skip {filename} (missing description or label column)')
        return None

    # Resolve labels first: it is the cheap filter, and on Crunchbase it discards
    # ~40% of rows before the expensive text pass ever touches them.
    labels = df[lcol].map(lambda v: resolve_label(v if pd.isna(v) is False else None))
    keep = labels.notna()
    dropped_label = int((~keep).sum())

    sub = df.loc[keep, dcols]
    texts = [best_text(vals) for vals in sub.itertuples(index=False, name=None)]

    out = pd.DataFrame({
        'text': texts,
        'industry': labels[keep].values,
        'source': os.path.basename(filename),
    })
    dropped_text = int(out['text'].isna().sum())
    out = out.dropna(subset=['text'])
    print(
        f'  {os.path.basename(filename):32s} read={len(df):>6}  kept={len(out):>6}'
        f'  (no usable text {dropped_text}, unmappable label {dropped_label})'
    )
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', required=True, help='folder containing the raw CSVs')
    ap.add_argument('--min-per-class', type=int, default=60,
                    help='drop classes with fewer examples than this')
    args = ap.parse_args()

    print(f'Reading from {args.data}\n')
    frames = [f for f in (load_source(args.data, *s) for s in SOURCES) if f is not None and len(f)]
    if not frames:
        sys.exit('No usable data found.')

    corpus = pd.concat(frames, ignore_index=True)

    before = len(corpus)
    corpus['_key'] = corpus['text'].str.lower().str.replace(r'[^a-z0-9 ]', '', regex=True)
    corpus = corpus.drop_duplicates('_key').drop(columns='_key')
    print(f'\nDeduplicated: {before} -> {len(corpus)}')

    counts = corpus['industry'].value_counts()
    rare = counts[counts < args.min_per_class]
    if len(rare):
        print(f'Dropping {len(rare)} class(es) under {args.min_per_class} examples: {list(rare.index)}')
        corpus = corpus[~corpus['industry'].isin(rare.index)]

    os.makedirs(OUT_DIR, exist_ok=True)
    out_path = os.path.join(OUT_DIR, 'corpus.csv')
    corpus.to_csv(out_path, index=False)

    print(f'\nWrote {len(corpus)} rows across {corpus["industry"].nunique()} classes -> {out_path}\n')
    dist = corpus['industry'].value_counts()
    for name, n in dist.items():
        bar = '#' * max(1, int(n / dist.max() * 40))
        print(f'  {name:16s} {n:>6}  {bar}')


if __name__ == '__main__':
    main()
