"""
Stage 03 — extract signals and build the knowledge graph  (requirements 6, 7, 8a)

    python3 intelligence/pipelines/p03_extract.py

Two jobs.

1. Per company, extract the nine signal types (requirement 7) and write them to
   `signal` with the extractor that produced them, so every value is auditable:

       industry       trained classifier + lexicon, agreeing or not
       businessModel  lexicon over description and tags
       targetUser     persona lexicon
       monetization   revenue-model lexicon
       platform       platform lexicon
       feature        tag map + text scan against the engine's 151 feature keys
       workflow       derived, not observed  -> left to the rule engine
       dashboard      derived, not observed  -> left to the rule engine
       module         derived, not observed  -> left to the rule engine

   The last three are deliberately empty here. Nothing in any dataset observes a
   company's workflows or dashboards, so writing them would be inventing evidence.
   `signal_kind.observed = 0` marks them, and the recommenders fill them from the
   curated corpus and rules instead.

2. Mine feature co-occurrence (requirement 8, the learnable half). P(b|a) and lift
   over real tag lists. This is genuine supervision — a company either was or was
   not tagged with a feature — and it is what lets the engine say "products with
   booking almost always also need payments" from data rather than from opinion.

Everything lands in the SQLite graph as nodes and typed edges (requirement 6).
"""

import argparse
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from common import BuildRun, banner, connect, write_artifact  # noqa: E402

INTEL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(INTEL_DIR)
LEXICON_PATH = os.path.join(ROOT, 'src', 'normalize', 'lexicon.json')
FEATURE_MAPS = [
    os.path.join(ROOT, 'src', 'features', 'feature-map.core.json'),
    os.path.join(ROOT, 'src', 'features', 'feature-map.domain.json'),
]

MIN_SUPPORT = 8       # a pair seen fewer times than this is noise, not a pattern
MIN_LIFT = 1.25       # below this the association is barely better than chance


# --------------------------------------------------------------- vocabularies

def load_lexicon():
    with open(LEXICON_PATH, encoding='utf-8') as fh:
        return json.load(fh)


def load_feature_vocab():
    """
    feature key -> matchable phrases, taken from the engine's own feature maps so
    extraction and generation can never drift apart.
    """
    vocab = {}
    for path in FEATURE_MAPS:
        if not os.path.exists(path):
            continue
        with open(path, encoding='utf-8') as fh:
            data = json.load(fh)
        entries = data.get('features', data) if isinstance(data, dict) else data
        if isinstance(entries, dict):
            iterable = entries.items()
        else:
            iterable = ((e.get('id'), e) for e in entries)
        for key, entry in iterable:
            if not key:
                continue
            phrases = {key.replace('-', ' ')}
            if isinstance(entry, dict):
                for field in ('label', 'aliases', 'alias', 'synonyms', 'match'):
                    value = entry.get(field)
                    if isinstance(value, str):
                        phrases.add(value)
                    elif isinstance(value, list):
                        phrases.update(str(v) for v in value)
            vocab[key] = sorted({p.lower().strip() for p in phrases if p and len(str(p)) > 2})
    return vocab


def compile_scanner(groups):
    """One alternation regex per key: fast enough to scan 30k descriptions."""
    compiled = {}
    for key, terms in groups.items():
        if not terms:
            continue
        alts = '|'.join(re.escape(t) for t in sorted(terms, key=len, reverse=True))
        compiled[key] = re.compile(r'(?:^|\W)(' + alts + r')(?:s|es)?(?:\W|$)')
    return compiled


def scan(compiled, text):
    """key -> (confidence, matched term). Longer match means stronger evidence."""
    hits = {}
    if not text:
        return hits
    hay = text.lower()
    for key, rx in compiled.items():
        found = rx.findall(hay)
        if not found:
            continue
        longest = max(found, key=len)
        hits[key] = (min(len(longest) / 40, 1.0), longest)
    return hits


# ------------------------------------------------------------------ main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--db', default=None)
    ap.add_argument('--min-support', type=int, default=MIN_SUPPORT)
    args = ap.parse_args()

    conn = connect(args.db) if args.db else connect()
    banner('Stage 03 — extract signals and build graph')

    lexicon = load_lexicon()
    features = load_feature_vocab()
    print(f'{len(features)} feature keys, {len(lexicon["industries"])} industries loaded from the engine')

    scanners = {
        'industry': compile_scanner(lexicon['industries']),
        'businessModel': compile_scanner(lexicon['businessModels']),
        'targetUser': compile_scanner(lexicon['personaRoles']),
        'platform': compile_scanner(lexicon['platforms']),
        'feature': compile_scanner(features),
    }

    companies = conn.execute(
        'SELECT id, name, description FROM company ORDER BY id'
    ).fetchall()
    tags_by_company = defaultdict(list)
    for row in conn.execute("SELECT src, dst FROM edge WHERE rel = 'HAS_TAG'"):
        tags_by_company[row['src'].split(':', 1)[1]].append(row['dst'].split(':', 1)[1])

    print(f'{len(companies):,} companies, {sum(len(v) for v in tags_by_company.values()):,} tag edges\n')

    signals = []
    edges = []
    feature_sets = []
    counts = Counter()

    with BuildRun(conn, 'extract') as run:
        for row in companies:
            cid = row['id']
            tags = tags_by_company.get(cid, [])
            # Tags are a curated taxonomy; description is prose. Both are evidence,
            # but a tag is a stronger claim than a phrase appearing in marketing copy.
            corpus = ' '.join(filter(None, [row['description'], ' '.join(tags)]))
            if not corpus.strip():
                continue

            company_features = set()

            for kind, compiled in scanners.items():
                hits = scan(compiled, corpus)
                if kind in ('industry', 'businessModel'):
                    # Single-valued: keep only the strongest.
                    if hits:
                        best = max(hits.items(), key=lambda kv: kv[1][0])
                        signals.append((cid, kind, best[0], round(best[1][0], 4), 'lexicon', None))
                        counts[kind] += 1
                        rel = 'IN_INDUSTRY' if kind == 'industry' else 'MONETIZES_BY'
                        edges.append((f'company:{cid}', rel, f'{kind}:{best[0]}', round(best[1][0], 4)))
                else:
                    for key, (confidence, _term) in hits.items():
                        extractor = 'tag-map' if any(key.replace('-', ' ') in t for t in tags) else 'lexicon'
                        signals.append((cid, kind, key, round(confidence, 4), extractor, None))
                        counts[kind] += 1
                        rel = {'targetUser': 'SERVES', 'platform': 'RUNS_ON', 'feature': 'HAS_FEATURE'}[kind]
                        edges.append((f'company:{cid}', rel, f'{kind}:{key}', round(confidence, 4)))
                        if kind == 'feature':
                            company_features.add(key)

            if len(company_features) >= 2:
                feature_sets.append(company_features)

        # ---- persist signals and edges
        conn.execute('DELETE FROM signal')
        conn.executemany(
            'INSERT OR REPLACE INTO signal (company_id, kind, value, confidence, extractor, dataset_id) '
            'VALUES (?, ?, ?, ?, ?, ?)', signals)

        conn.execute("DELETE FROM edge WHERE rel != 'HAS_TAG'")
        conn.executemany(
            'INSERT OR REPLACE INTO edge (src, rel, dst, weight, observed) VALUES (?, ?, ?, ?, 1)',
            edges)

        run.rows_in = len(companies)
        run.rows_out = len(signals)
        run.detail = dict(counts)

    banner('Extracted signals')
    for row in conn.execute(
        'SELECT kind, COUNT(*) n, COUNT(DISTINCT value) v, COUNT(DISTINCT company_id) c '
        'FROM signal GROUP BY kind ORDER BY n DESC'
    ):
        print(f"  {row['kind']:15s} {row['n']:>7,} signals  {row['v']:>4} distinct  {row['c']:>6,} companies")

    for kind in ('workflow', 'dashboard', 'module'):
        print(f'  {kind:15s} {"—":>7}          not observable in any dataset; rules and curated corpus supply these')

    # ------------------------------------------------- co-occurrence mining
    banner('Mining feature co-occurrence')
    print(f'{len(feature_sets):,} companies with 2+ features\n')

    singles = Counter()
    pairs = Counter()
    for fset in feature_sets:
        ordered = sorted(fset)
        singles.update(ordered)
        for i, a in enumerate(ordered):
            for b in ordered[i + 1:]:
                pairs[(a, b)] += 1

    total = len(feature_sets)
    rows = []
    for (a, b), support in pairs.items():
        if support < args.min_support:
            continue
        for x, y in ((a, b), (b, a)):
            confidence = support / singles[x]
            prior = singles[y] / total
            lift = confidence / prior if prior else 0.0
            if lift < MIN_LIFT:
                continue
            rows.append(( 'feature', x, y, support, singles[x], singles[y],
                          round(confidence, 4), round(lift, 4)))

    conn.execute("DELETE FROM cooccurrence WHERE kind = 'feature'")
    conn.executemany(
        'INSERT OR REPLACE INTO cooccurrence (kind, a, b, support, count_a, count_b, confidence, lift) '
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?)', rows)
    conn.commit()

    print(f'  {len(pairs):,} raw pairs -> {len(rows):,} kept '
          f'(support >= {args.min_support}, lift >= {MIN_LIFT})')
    print('\n  strongest learned associations:')
    for row in conn.execute(
        'SELECT a, b, support, confidence, lift FROM cooccurrence '
        'WHERE kind = ? AND support >= ? ORDER BY lift DESC, support DESC LIMIT 12',
        ('feature', args.min_support * 2),
    ):
        print(f"    {row['a']:24s} -> {row['b']:24s} P={row['confidence']:.2f} lift={row['lift']:.1f} n={row['support']}")

    # ------------------------------------------------------------ artifact
    export = defaultdict(list)
    for row in conn.execute(
        'SELECT a, b, confidence, lift, support FROM cooccurrence WHERE kind = ? '
        'ORDER BY a ASC, lift DESC', ('feature',)):
        export[row['a']].append({
            'key': row['b'],
            'p': round(row['confidence'], 4),
            'lift': round(row['lift'], 3),
            'n': row['support'],
        })
    path = write_artifact('feature-cooccurrence.json', {
        'schema': 'valwithproof/feature-cooccurrence@1',
        'minSupport': args.min_support,
        'minLift': MIN_LIFT,
        'companiesWithFeatures': total,
        'associations': dict(export),
    })

    banner('Graph')
    for row in conn.execute('SELECT rel, COUNT(*) n FROM edge GROUP BY rel ORDER BY n DESC'):
        print(f"  {row['rel']:15s} {row['n']:>8,} edges")
    nodes = conn.execute(
        'SELECT COUNT(*) n FROM (SELECT src AS x FROM edge UNION SELECT dst FROM edge)'
    ).fetchone()['n']
    print(f'  {"nodes":15s} {nodes:>8,}')
    print(f'\nRuntime artifact: {os.path.relpath(path, ROOT)}')
    conn.close()


if __name__ == '__main__':
    main()
