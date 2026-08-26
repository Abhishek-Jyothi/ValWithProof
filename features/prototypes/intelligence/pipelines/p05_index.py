"""
Stage 05 — export runtime indexes  (requirements 9, 11 inputs)

    python3 intelligence/pipelines/p05_index.py

The Node runtime must not open SQLite, must not call out, and must start fast.
So the graph is compiled down to two JSON artifacts it memory-maps at boot:

    structure-index.json      curated structures + their flattened elements
    feature-priors.json       P(feature | industry) mined from the graph

Co-occurrence was already exported by stage 03. Together these three files are
the entire runtime knowledge base — everything else in the database is build-time
scaffolding.

Nothing here is learned in a way the runtime can drift from: the artifacts carry
the build id of the graph they came from, and the runtime refuses artifacts whose
schema version it does not recognise.
"""

import argparse
import json
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from common import banner, connect, now, stable_hash, write_artifact  # noqa: E402

INTEL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(INTEL_DIR)

MIN_INDUSTRY_SUPPORT = 25   # below this an industry's priors are noise
TOP_FEATURES_PER_INDUSTRY = 40


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--db', default=None)
    args = ap.parse_args()

    conn = connect(args.db) if args.db else connect()
    banner('Stage 05 — export runtime indexes')

    # ---------------------------------------------------- structure index
    structures = []
    for row in conn.execute('SELECT * FROM structure ORDER BY id'):
        body = json.loads(row['body_json'])
        elements = defaultdict(list)
        for element in conn.execute(
            'SELECT element_type, element_key, element_label, persona, payload_json '
            'FROM structure_element WHERE structure_id = ? ORDER BY element_type, element_key',
            (row['id'],),
        ):
            elements[element['element_type']].append(json.loads(element['payload_json']))

        structures.append({
            'id': row['id'],
            'product': row['product'],
            'vendor': row['vendor'],
            'industry': row['industry'],
            'businessModel': row['business_model'],
            'platform': (row['platform'] or '').split(',') if row['platform'] else [],
            'provenance': row['provenance'],
            'evidenceUrl': row['evidence_url'],
            'confidence': row['confidence'],
            'features': sorted(
                r['feature_key'] for r in conn.execute(
                    'SELECT feature_key FROM structure_feature WHERE structure_id = ?', (row['id'],))
            ),
            'targetUsers': body.get('signals', {}).get('targetUsers', []),
            'monetization': body.get('signals', {}).get('monetization', []),
            'elements': dict(elements),
        })

    observed = sum(1 for s in structures if s['provenance'] in ('observed', 'documented'))
    print(f'  {len(structures)} structure(s), {observed} with real evidence')

    # ---------------------------------------------------- feature priors
    # P(feature | industry): of companies we resolved to this industry, what
    # fraction show each feature. Observed, not asserted.
    industry_totals = {
        r['value']: r['n'] for r in conn.execute(
            "SELECT value, COUNT(DISTINCT company_id) n FROM signal WHERE kind = 'industry' GROUP BY value")
    }

    priors = {}
    for industry, total in sorted(industry_totals.items()):
        if total < MIN_INDUSTRY_SUPPORT:
            continue
        rows = conn.execute(
            "SELECT f.value AS feature, COUNT(DISTINCT f.company_id) n "
            "FROM signal f "
            "JOIN signal i ON i.company_id = f.company_id AND i.kind = 'industry' AND i.value = ? "
            "WHERE f.kind = 'feature' GROUP BY f.value HAVING n >= 3 "
            "ORDER BY n DESC LIMIT ?",
            (industry, TOP_FEATURES_PER_INDUSTRY),
        ).fetchall()
        if not rows:
            continue
        priors[industry] = {
            'companies': total,
            'features': [
                {'key': r['feature'], 'p': round(r['n'] / total, 4), 'n': r['n']}
                for r in rows
            ],
        }

    print(f'  {len(priors)} industries with feature priors '
          f'(>= {MIN_INDUSTRY_SUPPORT} companies)')

    # --------------------------------------------------------- build id
    fingerprint = stable_hash({
        'structures': [s['id'] for s in structures],
        'industries': sorted(priors.keys()),
        'companies': conn.execute('SELECT COUNT(*) c FROM company').fetchone()['c'],
        'signals': conn.execute('SELECT COUNT(*) c FROM signal').fetchone()['c'],
    })

    p1 = write_artifact('structure-index.json', {
        'schema': 'valwithproof/structure-index@1',
        'graphBuildId': fingerprint,
        'builtAt': now(),
        'counts': {
            'structures': len(structures),
            'withEvidence': observed,
            'archetypes': len(structures) - observed,
        },
        'structures': structures,
    })

    p2 = write_artifact('feature-priors.json', {
        'schema': 'valwithproof/feature-priors@1',
        'graphBuildId': fingerprint,
        'builtAt': now(),
        'minIndustrySupport': MIN_INDUSTRY_SUPPORT,
        'priors': priors,
    })

    banner('Runtime artifacts')
    for path in (p1, p2, os.path.join(INTEL_DIR, 'artifacts', 'feature-cooccurrence.json')):
        if os.path.exists(path):
            print(f'  {os.path.relpath(path, ROOT):52s} {os.path.getsize(path) / 1024:>8.0f} KB')
    print(f'\n  graph build id: {fingerprint}')

    print('\n  top feature priors by industry:')
    for industry in sorted(priors)[:6]:
        top = ', '.join(f"{f['key']}({f['p']:.0%})" for f in priors[industry]['features'][:5])
        print(f"    {industry:16s} n={priors[industry]['companies']:>5}  {top}")

    conn.close()


if __name__ == '__main__':
    main()
