"""
Stage 02 — normalize schemas and deduplicate  (requirements 3, 4, 5)

    python3 intelligence/pipelines/p02_normalize.py

Reads every catalogued dataset with a non-zero modelling weight, maps its native
columns onto the canonical company record, and merges rows that refer to the same
real company across sources.

Column mapping is role-driven. Stage 01 already tagged each column with a role
(name, description, category, url, ...), so this stage does not care what a source
called its columns — only what they mean. A new source usually needs no code.

Deduplication runs strongest-evidence-first and records how each match was made:

    domain           same registrable domain            -> certain
    exact-name       identical raw name + same country  -> near certain
    normalized-name  same name after suffix stripping   -> strong
    (no fuzzy pass by default: on 300k names it produces more false merges than
     true ones, and a wrong merge silently corrupts every downstream statistic)

Datasets are processed in a fixed order (trust, then weight, then id) so the same
inputs always produce the same company ids.
"""

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from common import (  # noqa: E402
    BuildRun, banner, clean_text, connect, normalize_domain, normalize_name, now,
    read_csv, split_tags, stable_hash,
)

# Roles we actually consume. Everything else is kept in `extra` by design.
WANTED_ROLES = ('name', 'description', 'category', 'url', 'location', 'date', 'money', 'people', 'status')

MIN_DESCRIPTION = 25


def pick_columns(schema):
    """
    Choose one column per role.

    Where several columns share a role, prefer the one with the most content:
    Crunchbase has `description`, `short_description` and `overview`, and only
    `overview` carries real prose.
    """
    chosen = {}
    for role in WANTED_ROLES:
        candidates = [(name, meta) for name, meta in schema.items() if meta.get('role') == role]
        if not candidates:
            continue
        if role == 'description':
            candidates.sort(key=lambda kv: (kv[1].get('avgLen', 0), kv[1].get('fillRate', 0)), reverse=True)
        else:
            candidates.sort(key=lambda kv: (kv[1].get('fillRate', 0), -len(kv[0])), reverse=True)
        chosen[role] = [c[0] for c in candidates[:3]]
    return chosen


def best_value(row, columns, transform=None, min_len=0, raw=False):
    """
    First non-empty value across candidate columns; longest wins for text.

    `raw=True` skips clean_text, which is required for URL columns — clean_text
    strips URLs out of prose, so running it before the domain extractor would
    delete exactly the value being extracted.
    """
    best = None
    for column in columns or []:
        if column not in row:
            continue
        if raw:
            value = row[column]
            if value is None or str(value).strip().lower() in {'', 'nan', 'none', '-'}:
                continue
            value = str(value).strip()
        else:
            value = clean_text(row[column], min_len=min_len)
            if not value:
                continue
        if transform:
            value = transform(value)
            if not value:
                continue
        if best is None or len(str(value)) > len(str(best)):
            best = value
    return best


def to_year(value):
    if value is None:
        return None
    digits = ''.join(ch for ch in str(value) if ch.isdigit())
    if len(digits) >= 4:
        year = int(digits[:4])
        if 1800 <= year <= 2100:
            return year
    return None


class CompanyIndex:
    """
    In-memory identity resolver.

    Two dictionaries rather than repeated SQL: a 300k-row join per lookup would
    dominate runtime, and the whole index is only a few tens of MB.
    """

    def __init__(self):
        self.by_domain = {}
        self.by_name = {}
        self.records = {}

    def resolve(self, name, normalized, domain, country):
        if domain and domain in self.by_domain:
            return self.by_domain[domain], 'domain', 1.0
        key = (normalized, country or '')
        if key in self.by_name:
            return self.by_name[key], 'exact-name', 0.95
        if (normalized, '') in self.by_name:
            return self.by_name[(normalized, '')], 'normalized-name', 0.85
        return None, None, 0.0

    def add(self, record):
        cid = record['id']
        self.records[cid] = record
        if record.get('domain'):
            self.by_domain.setdefault(record['domain'], cid)
        self.by_name.setdefault((record['normalizedName'], record.get('country') or ''), cid)
        self.by_name.setdefault((record['normalizedName'], ''), cid)
        return cid

    def merge(self, cid, record, strategy, score):
        existing = self.records[cid]
        # Longest description wins: more text means more signal downstream.
        if record.get('description') and len(record['description']) > (existing.get('descriptionLength') or 0):
            existing['description'] = record['description']
            existing['descriptionLength'] = len(record['description'])
        for field in ('domain', 'country', 'city', 'foundedYear', 'status'):
            if not existing.get(field) and record.get(field):
                existing[field] = record[field]
                if field == 'domain':
                    self.by_domain.setdefault(record['domain'], cid)
        existing['tags'] = sorted(set(existing.get('tags', [])) | set(record.get('tags', [])))
        existing['provenance'].extend(
            dict(p, matchStrategy=strategy, matchScore=score) for p in record['provenance']
        )
        return existing


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--db', default=None)
    ap.add_argument('--limit-rows', type=int, default=None,
                    help='cap rows read per dataset (useful for a fast smoke run)')
    ap.add_argument('--min-weight', type=float, default=0.3,
                    help='skip dataset categories below this modelling weight')
    args = ap.parse_args()

    conn = connect(args.db) if args.db else connect()
    banner('Stage 02 — normalize and deduplicate')

    datasets = conn.execute(
        'SELECT d.*, s.trust FROM dataset d JOIN source s ON s.id = d.source_id '
        'WHERE d.weight >= ? ORDER BY s.trust DESC, d.weight DESC, d.id ASC',
        (args.min_weight,),
    ).fetchall()
    print(f'{len(datasets)} dataset(s) above weight {args.min_weight}\n')

    index = CompanyIndex()
    stats = {'read': 0, 'kept': 0, 'merged': 0, 'skipped_no_name': 0}
    per_strategy = {}

    with BuildRun(conn, 'normalize') as run:
        for ds in datasets:
            schema = json.loads(ds['schema_json'])
            columns = pick_columns(schema)
            if 'name' not in columns:
                print(f"  ·  {ds['filename'][:44]:44s} no name column — skipped")
                continue

            try:
                df = read_csv(ds['path'], nrows=args.limit_rows)
            except Exception as exc:
                print(f"  !  {ds['filename'][:44]:44s} {type(exc).__name__}")
                continue

            df.columns = [str(c).strip() for c in df.columns]
            kept_here = merged_here = 0

            for row_index, row in enumerate(df.to_dict('records')):
                stats['read'] += 1
                name = best_value(row, columns.get('name'))
                if not name:
                    stats['skipped_no_name'] += 1
                    continue
                normalized = normalize_name(name)
                if not normalized:
                    stats['skipped_no_name'] += 1
                    continue

                domain = best_value(row, columns.get('url'), transform=normalize_domain, raw=True)
                description = best_value(row, columns.get('description'), min_len=MIN_DESCRIPTION)
                country = best_value(row, columns.get('location'))
                founded = to_year(best_value(row, columns.get('date')))

                tags = []
                for column in columns.get('category') or []:
                    tags.extend(split_tags(row.get(column)))

                record = {
                    'id': stable_hash(f'{normalized}|{domain or ""}'),
                    'name': name,
                    'normalizedName': normalized,
                    'domain': domain,
                    'description': description,
                    'descriptionLength': len(description) if description else 0,
                    'country': (country or '')[:64] or None,
                    'foundedYear': founded,
                    'tags': sorted(set(t for t in tags if t)),
                    'provenance': [{
                        'sourceId': ds['source_id'],
                        'datasetId': ds['id'],
                        'rowIndex': row_index,
                        'matchStrategy': 'seed',
                        'matchScore': 1.0,
                        'trust': float(ds['trust']),
                    }],
                }

                cid, strategy, score = index.resolve(name, normalized, domain, record['country'])
                if cid:
                    index.merge(cid, record, strategy, score)
                    per_strategy[strategy] = per_strategy.get(strategy, 0) + 1
                    stats['merged'] += 1
                    merged_here += 1
                else:
                    index.add(record)
                    stats['kept'] += 1
                    kept_here += 1

            print(f"  ok {ds['filename'][:44]:44s} +{kept_here:>6} new  {merged_here:>6} merged")

        run.rows_in = stats['read']
        run.rows_out = len(index.records)
        run.detail = {**stats, 'strategies': per_strategy}

    # ---- persist
    banner('Writing companies')
    timestamp = now()
    conn.execute('DELETE FROM company_mention')
    conn.execute('DELETE FROM company')

    conn.executemany(
        'INSERT INTO company (id, name, normalized_name, domain, country, founded_year, '
        'description, description_len, source_count, first_seen, last_seen) '
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
            (
                r['id'], r['name'], r['normalizedName'], r.get('domain'), r.get('country'),
                r.get('foundedYear'), r.get('description'), r.get('descriptionLength', 0),
                len({p['datasetId'] for p in r['provenance']}), timestamp, timestamp,
            )
            for r in index.records.values()
        ],
    )

    mentions = []
    for r in index.records.values():
        seen = set()
        for p in r['provenance']:
            key = (r['id'], p['datasetId'], p['rowIndex'])
            if key in seen:
                continue
            seen.add(key)
            mentions.append((r['id'], p['datasetId'], p['rowIndex'], r['name'],
                             p.get('matchStrategy', 'seed'), p.get('matchScore', 1.0)))
    conn.executemany(
        'INSERT OR IGNORE INTO company_mention '
        '(company_id, dataset_id, row_index, raw_name, match_strategy, match_score) '
        'VALUES (?, ?, ?, ?, ?, ?)',
        mentions,
    )

    # Tags land as edges now so stage 03 can mine co-occurrence straight from SQL.
    conn.execute("DELETE FROM edge WHERE rel = 'HAS_TAG'")
    conn.executemany(
        'INSERT OR IGNORE INTO edge (src, rel, dst, weight, observed) VALUES (?, ?, ?, ?, 1)',
        [(f"company:{r['id']}", 'HAS_TAG', f'tag:{t.lower()}', 1.0)
         for r in index.records.values() for t in r.get('tags', [])],
    )
    conn.commit()

    total = stats['read']
    print(f"  rows read        {total:>9,}")
    print(f"  unique companies {len(index.records):>9,}")
    print(f"  merged           {stats['merged']:>9,}  ({stats['merged'] / max(total, 1):.1%} of rows)")
    print(f"  no usable name   {stats['skipped_no_name']:>9,}")
    print(f"  mentions kept    {len(mentions):>9,}")
    print('\n  merge evidence:')
    for strategy, n in sorted(per_strategy.items(), key=lambda kv: -kv[1]):
        print(f'    {strategy:18s} {n:>8,}')

    with_desc = conn.execute('SELECT COUNT(*) c FROM company WHERE description_len >= ?', (MIN_DESCRIPTION,)).fetchone()['c']
    corroborated = conn.execute('SELECT COUNT(*) c FROM company WHERE source_count > 1').fetchone()['c']
    print(f'\n  with description  {with_desc:>9,}')
    print(f'  in 2+ datasets    {corroborated:>9,}')
    conn.close()


if __name__ == '__main__':
    main()
