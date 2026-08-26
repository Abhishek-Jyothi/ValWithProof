"""
Stage 01 — discover and classify datasets  (requirements 1 and 2)

    python3 intelligence/pipelines/p01_discover.py --data "/path/to/datasets"

Walks every enabled source in config/sources.registry.json, fingerprints each
file, infers its column schema, and classifies it against the category taxonomy.

Classification is signature-based, not name-based: a file called `abc.csv` is
categorised by the columns it actually contains. Filenames lie; schemas do not.

Network sources are declared in the registry but disabled by default. Enabling
one requires its credential env var to be present; the pipeline never invents
credentials and never crawls outside the registry.
"""

import argparse
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from common import (  # noqa: E402
    BuildRun, banner, connect, file_hash, load_registry, now, read_csv, stable_hash,
)

SAMPLE_ROWS = 500

# Column-name fragments that reveal what a table is for.
ROLE_HINTS = {
    'name': ('name', 'company', 'startup', 'organization', 'brand', 'product'),
    'description': ('description', 'summary', 'about', 'overview', 'pitch', 'tagline', 'what it does'),
    'category': ('category', 'industry', 'sector', 'vertical', 'market', 'tag', 'segment'),
    'url': ('url', 'website', 'homepage', 'domain', 'link'),
    'location': ('country', 'city', 'region', 'state', 'location', 'hq'),
    'date': ('date', 'founded', 'year', 'at'),
    'money': ('funding', 'valuation', 'amount', 'revenue', 'raised', 'ask', 'deal'),
    'people': ('employee', 'team size', 'headcount', 'laid off', 'staff'),
    'status': ('status', 'stage', 'round'),
}


def infer_schema(df):
    """Column -> {dtype, role, fillRate}. The role is what the classifier reads."""
    schema = {}
    for column in df.columns:
        name = str(column).strip()
        lower = name.lower()
        series = df[column]
        role = None
        for candidate, hints in ROLE_HINTS.items():
            if any(h in lower for h in hints):
                role = candidate
                break
        non_null = int(series.notna().sum())
        avg_len = 0
        if series.dtype == object and non_null:
            avg_len = int(series.dropna().astype(str).str.len().mean())
        schema[name] = {
            'dtype': str(series.dtype),
            'role': role,
            'fillRate': round(non_null / max(len(df), 1), 3),
            'avgLen': avg_len,
        }
    return schema


def classify(schema, taxonomy):
    """
    Score each category by how much of its signature the file's columns cover.

    Returns (category, confidence). Ties break toward the higher-weight category
    so a file that looks like both a directory and a funding table is treated as
    the more useful of the two.
    """
    columns = ' '.join(schema.keys()).lower()
    best, best_score = 'unknown', 0.0

    for category, spec in taxonomy.items():
        signature = spec.get('signature') or []
        if not signature:
            continue
        hits = sum(1 for token in signature if token.lower() in columns)
        score = hits / len(signature)
        if score > best_score or (score == best_score and score > 0 and spec.get('weight', 0) > taxonomy[best].get('weight', 0)):
            best, best_score = category, score

    # A directory needs prose to be useful to us; without it, it is just a list.
    has_description = any(
        v['role'] == 'description' and v['avgLen'] >= 30 for v in schema.values()
    )
    if best == 'company-directory' and not has_description:
        best_score *= 0.5

    return best, round(best_score, 3)


def iter_local_files(root):
    for dirpath, _dirnames, filenames in os.walk(root):
        for filename in sorted(filenames):
            if filename.lower().endswith(('.csv', '.tsv')):
                yield os.path.join(dirpath, filename)


def register_sources(conn, registry):
    for source in registry['sources']:
        conn.execute(
            'INSERT OR REPLACE INTO source (id, name, kind, licence, trust, enabled, registered_at) '
            'VALUES (?, ?, ?, ?, ?, ?, ?)',
            (
                source['id'], source['name'], source['kind'], source.get('licence'),
                float(source.get('trust', 0.5)), 1 if source.get('enabled') else 0, now(),
            ),
        )
    conn.commit()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', help='root folder for the local source (overrides ${VWP_DATA_DIR})')
    ap.add_argument('--db', default=None)
    args = ap.parse_args()

    registry = load_registry()
    taxonomy = registry['categoryTaxonomy']
    conn = connect(args.db) if args.db else connect()

    register_sources(conn, registry)

    banner('Stage 01 — discover and classify')

    enabled = [s for s in registry['sources'] if s.get('enabled')]
    skipped = [s for s in registry['sources'] if not s.get('enabled')]
    print(f'{len(enabled)} source(s) enabled, {len(skipped)} declared but disabled')

    with BuildRun(conn, 'discover') as run:
        found = 0
        for source in enabled:
            access = source.get('access', {})
            if access.get('method') != 'filesystem':
                print(f"  {source['id']}: {access.get('method')} access is declared but not run here")
                continue

            root = args.data if source['id'] == 'local.valwithproof' and args.data else access.get('path', '')
            root = os.path.expandvars(root)
            if not root or not os.path.isdir(root):
                print(f"  {source['id']}: path not available ({root or 'unset'}) — skipped")
                continue

            print(f"\n  {source['id']}  ->  {root}")
            for path in iter_local_files(root):
                try:
                    df = read_csv(path, nrows=SAMPLE_ROWS)
                except Exception as exc:
                    print(f'    ! {os.path.basename(path)}: unreadable ({type(exc).__name__})')
                    continue

                schema = infer_schema(df)
                category, confidence = classify(schema, taxonomy)
                content = file_hash(path)
                dataset_id = stable_hash(content, 16)

                # Row count without loading the file into memory.
                with open(path, 'rb') as fh:
                    rows = max(sum(1 for _ in fh) - 1, 0)

                conn.execute(
                    'INSERT OR REPLACE INTO dataset '
                    '(id, source_id, path, filename, category, category_conf, rows, columns, bytes, '
                    ' content_hash, schema_json, weight, ingested_at) '
                    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    (
                        dataset_id, source['id'], path, os.path.basename(path),
                        category, confidence, rows, len(df.columns),
                        os.path.getsize(path), content,
                        __import__('json').dumps(schema),
                        float(taxonomy.get(category, {}).get('weight', 0)),
                        now(),
                    ),
                )
                found += 1
                flag = ' ' if taxonomy.get(category, {}).get('weight', 0) > 0 else '·'
                print(f'    {flag} {os.path.basename(path)[:42]:42s} {category:20s} conf={confidence:.2f} rows={rows}')

        conn.commit()
        run.rows_out = found
        run.detail = {'datasets': found}

    banner('Catalogue')
    for row in conn.execute(
        'SELECT category, COUNT(*) n, SUM(rows) r, ROUND(AVG(weight),2) w '
        'FROM dataset GROUP BY category ORDER BY w DESC, n DESC'
    ):
        use = 'modelled' if (row['w'] or 0) > 0 else 'catalogued only'
        print(f"  {row['category']:22s} {row['n']:>3} files  {row['r'] or 0:>9,} rows  weight={row['w']}  ({use})")

    print(f'\nDatabase: {os.path.abspath(args.db or connect.__defaults__[0])}')
    conn.close()


if __name__ == '__main__':
    main()
