"""
Stage 04 — validate and load the curated structure corpus  (requirement 8b)

    python3 intelligence/pipelines/p04_seed.py
    python3 intelligence/pipelines/p04_seed.py --strict     # fail on any warning

This corpus is the only ground truth for prototype structure in the system, so
validation is deliberately unforgiving:

  * every record is checked against seed-structure.schema.json
  * `observed` and `documented` records MUST carry checkable evidence
  * feature keys MUST exist in the engine's feature maps — a typo silently
    removes a record from retrieval, which is worse than a crash
  * flow steps MUST reference declared pages
  * dashboard widget keys MUST reference declared widgets
  * duplicate ids across files are a hard error

The validator is dependency-free (no jsonschema package): it implements the
subset of draft-07 the seed schema uses, so contributors need nothing installed.
"""

import argparse
import glob
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from common import BuildRun, banner, connect, now  # noqa: E402

INTEL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(INTEL_DIR)
SEED_DIR = os.path.join(INTEL_DIR, 'seed', 'structures')
SCHEMA_PATH = os.path.join(INTEL_DIR, 'schemas', 'seed-structure.schema.json')
FEATURE_MAPS = [
    os.path.join(ROOT, 'src', 'features', 'feature-map.core.json'),
    os.path.join(ROOT, 'src', 'features', 'feature-map.domain.json'),
]

ELEMENT_TYPES = {
    'pages': 'page', 'dashboards': 'dashboard', 'widgets': 'widget',
    'flows': 'flow', 'adminPanels': 'admin', 'entities': 'entity',
    'apis': 'api', 'notifications': 'notification', 'analytics': 'analytics',
}


# ------------------------------------------------------- minimal validator

class Validator:
    """Draft-07 subset: $ref, type, required, enum, additionalProperties, items,
    minItems, minLength, pattern, const. Enough for this schema, nothing more."""

    def __init__(self, schema):
        self.schema = schema
        self.errors = []

    def validate(self, instance):
        self.errors = []
        self._check(instance, self.schema, '$')
        return self.errors

    def _resolve(self, node):
        while '$ref' in node:
            ref = node['$ref']
            if not ref.startswith('#/'):
                return node
            target = self.schema
            for part in ref[2:].split('/'):
                target = target[part]
            node = target
        return node

    def _fail(self, path, message):
        self.errors.append(f'{path}: {message}')

    def _check(self, value, node, path):
        node = self._resolve(node)

        expected = node.get('type')
        if expected:
            types = expected if isinstance(expected, list) else [expected]
            if not any(self._is_type(value, t) for t in types):
                self._fail(path, f'expected {"/".join(types)}, got {type(value).__name__}')
                return

        if 'const' in node and value != node['const']:
            self._fail(path, f'must equal {node["const"]!r}')
        if 'enum' in node and value not in node['enum']:
            self._fail(path, f'{value!r} not one of {node["enum"]}')

        if isinstance(value, str):
            if 'minLength' in node and len(value) < node['minLength']:
                self._fail(path, f'shorter than {node["minLength"]}')
            if 'pattern' in node:
                import re
                if not re.search(node['pattern'], value):
                    self._fail(path, f'{value!r} does not match {node["pattern"]}')

        if isinstance(value, list):
            if 'minItems' in node and len(value) < node['minItems']:
                self._fail(path, f'needs at least {node["minItems"]} item(s)')
            if 'items' in node:
                for i, item in enumerate(value):
                    self._check(item, node['items'], f'{path}[{i}]')

        if isinstance(value, dict):
            for key in node.get('required', []):
                if key not in value:
                    self._fail(path, f'missing required property {key!r}')
            properties = node.get('properties', {})
            if node.get('additionalProperties') is False:
                for key in value:
                    if key not in properties:
                        self._fail(path, f'unexpected property {key!r}')
            for key, sub in properties.items():
                if key in value and value[key] is not None:
                    self._check(value[key], sub, f'{path}.{key}')

    @staticmethod
    def _is_type(value, name):
        if name == 'null':
            return value is None
        if name == 'string':
            return isinstance(value, str)
        if name == 'integer':
            return isinstance(value, int) and not isinstance(value, bool)
        if name == 'number':
            return isinstance(value, (int, float)) and not isinstance(value, bool)
        if name == 'boolean':
            return isinstance(value, bool)
        if name == 'array':
            return isinstance(value, list)
        if name == 'object':
            return isinstance(value, dict)
        return True


# ------------------------------------------------------ semantic checks

def load_feature_keys():
    keys = set()
    for path in FEATURE_MAPS:
        if not os.path.exists(path):
            continue
        with open(path, encoding='utf-8') as fh:
            data = json.load(fh)
        entries = data if isinstance(data, list) else data.get('features', [])
        for entry in entries:
            key = entry.get('id') if isinstance(entry, dict) else entry
            if key:
                keys.add(key)
    return keys


def semantic_check(record, feature_keys):
    """Cross-reference checks the JSON schema cannot express."""
    errors, warnings = [], []
    structure = record.get('structure', {})

    page_keys = {p['key'] for p in structure.get('pages', [])}
    widget_keys = {w['key'] for w in structure.get('widgets', [])}
    entity_keys = {e['key'] for e in structure.get('entities', [])}

    declared = set(record.get('signals', {}).get('features', []))
    unknown = sorted(declared - feature_keys)
    if unknown:
        errors.append(f'unknown feature keys (not in the engine feature maps): {unknown}')

    for flow in structure.get('flows', []):
        missing = [s for s in flow.get('steps', []) if s not in page_keys]
        if missing:
            errors.append(f'flow {flow["key"]!r} references undeclared pages: {missing}')

    for dashboard in structure.get('dashboards', []):
        missing = [w for w in dashboard.get('widgetKeys', []) if w not in widget_keys]
        if missing:
            errors.append(f'dashboard {dashboard["key"]!r} references undeclared widgets: {missing}')

    for panel in structure.get('adminPanels', []):
        missing = [e for e in panel.get('entityKeys', []) if e not in entity_keys]
        if missing:
            warnings.append(f'admin panel {panel["key"]!r} references entities not declared here: {missing}')

    for entity in structure.get('entities', []):
        for field in entity.get('fields', []):
            if field.get('type') == 'ref' and not field.get('ref'):
                errors.append(f'entity {entity["key"]!r} field {field["name"]!r} is a ref with no target')

    navigation = structure.get('navigation') or {}
    for group in ('primary', 'secondary', 'footer', 'mobileTabs'):
        missing = [k for k in navigation.get(group, []) if k not in page_keys]
        if missing:
            errors.append(f'navigation.{group} references undeclared pages: {missing}')

    # Provenance integrity — the reason this corpus is worth anything.
    provenance = record.get('provenance')
    if provenance in ('observed', 'documented'):
        evidence = record.get('evidence')
        if not evidence or not evidence.get('url'):
            errors.append(f'provenance {provenance!r} requires evidence.url so a reviewer can verify it')
        elif not evidence.get('capturedAt'):
            errors.append(f'provenance {provenance!r} requires evidence.capturedAt')

    covered = [k for k in ELEMENT_TYPES if structure.get(k)]
    if len(covered) < 4:
        warnings.append(f'thin record: only {len(covered)} element type(s) populated')

    return errors, warnings


# ------------------------------------------------------------------ main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--db', default=None)
    ap.add_argument('--strict', action='store_true', help='treat warnings as failures')
    args = ap.parse_args()

    with open(SCHEMA_PATH, encoding='utf-8') as fh:
        schema = json.load(fh)
    validator = Validator(schema)
    feature_keys = load_feature_keys()

    banner('Stage 04 — validate and load curated structures')
    paths = sorted(glob.glob(os.path.join(SEED_DIR, '*.json')))
    print(f'{len(paths)} record(s) in {os.path.relpath(SEED_DIR, ROOT)}, '
          f'{len(feature_keys)} known feature keys\n')

    records, seen_ids = [], {}
    total_errors = total_warnings = 0

    for path in paths:
        name = os.path.basename(path)
        try:
            with open(path, encoding='utf-8') as fh:
                record = json.load(fh)
        except json.JSONDecodeError as exc:
            print(f'  FAIL {name}: invalid JSON — {exc}')
            total_errors += 1
            continue

        errors = validator.validate(record)
        semantic_errors, warnings = semantic_check(record, feature_keys)
        errors.extend(semantic_errors)

        rid = record.get('id')
        if rid in seen_ids:
            errors.append(f'duplicate id {rid!r}, already used by {seen_ids[rid]}')
        elif rid:
            seen_ids[rid] = name

        if errors:
            print(f'  FAIL {name}')
            for error in errors[:8]:
                print(f'        {error}')
            total_errors += len(errors)
            continue

        for warning in warnings:
            print(f'  warn {name}: {warning}')
        total_warnings += len(warnings)

        elements = sum(len(record['structure'].get(k, [])) for k in ELEMENT_TYPES)
        print(f'  ok   {name[:42]:42s} {record["provenance"]:10s} '
              f'{len(record["signals"]["features"]):>2} features, {elements:>3} elements')
        records.append(record)

    if total_errors:
        print(f'\n{total_errors} error(s). Nothing loaded.')
        sys.exit(1)
    if total_warnings and args.strict:
        print(f'\n{total_warnings} warning(s) and --strict is set. Nothing loaded.')
        sys.exit(1)

    # ---- load
    conn = connect(args.db) if args.db else connect()
    with BuildRun(conn, 'seed') as run:
        conn.execute('DELETE FROM structure_element')
        conn.execute('DELETE FROM structure_feature')
        conn.execute('DELETE FROM structure')

        elements = []
        features = []
        for record in records:
            signals = record['signals']
            evidence = record.get('evidence') or {}
            conn.execute(
                'INSERT INTO structure (id, product, vendor, industry, business_model, platform, '
                'provenance, evidence_url, captured_at, curator, confidence, body_json) '
                'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                (
                    record['id'], record['product'], record.get('vendor'), signals['industry'],
                    signals.get('businessModel'), ','.join(signals.get('platform', [])),
                    record['provenance'], evidence.get('url'), evidence.get('capturedAt'),
                    record.get('curator'), float(record.get('confidence', 1.0)),
                    json.dumps(record, separators=(',', ':')),
                ),
            )
            for feature in signals['features']:
                features.append((record['id'], feature))

            structure = record['structure']
            for group, element_type in ELEMENT_TYPES.items():
                for item in structure.get(group, []):
                    key = item.get('key') or item.get('path')
                    if not key:
                        continue
                    elements.append((
                        record['id'], element_type, key,
                        item.get('label') or item.get('purpose'),
                        item.get('persona') or item.get('audience'),
                        json.dumps(item, separators=(',', ':')),
                    ))

            navigation = structure.get('navigation')
            if navigation:
                elements.append((record['id'], 'nav', navigation.get('pattern', 'unknown'),
                                 'Navigation', None, json.dumps(navigation, separators=(',', ':'))))
            for group in ('auth', 'payments'):
                if structure.get(group):
                    elements.append((record['id'], group if group == 'auth' else 'payment',
                                     group, group.title(), None,
                                     json.dumps(structure[group], separators=(',', ':'))))

        conn.executemany(
            'INSERT OR REPLACE INTO structure_element '
            '(structure_id, element_type, element_key, element_label, persona, payload_json) '
            'VALUES (?, ?, ?, ?, ?, ?)', elements)
        conn.executemany(
            'INSERT OR IGNORE INTO structure_feature (structure_id, feature_key) VALUES (?, ?)',
            features)
        conn.executemany(
            'INSERT OR REPLACE INTO edge (src, rel, dst, weight, observed) VALUES (?, ?, ?, ?, ?)',
            [(f'structure:{sid}', 'IMPLEMENTS', f'feature:{fk}', 1.0, 1) for sid, fk in features])
        conn.commit()

        run.rows_in = len(records)
        run.rows_out = len(elements)

    banner('Loaded')
    for row in conn.execute(
        'SELECT element_type, COUNT(*) n, COUNT(DISTINCT structure_id) s '
        'FROM structure_element GROUP BY element_type ORDER BY n DESC'
    ):
        print(f"  {row['element_type']:14s} {row['n']:>4} elements across {row['s']} structure(s)")

    observed = conn.execute(
        "SELECT COUNT(*) c FROM structure WHERE provenance IN ('observed','documented')"
    ).fetchone()['c']
    archetypes = conn.execute("SELECT COUNT(*) c FROM structure WHERE provenance = 'archetype'").fetchone()['c']

    print(f'\n  observed/documented  {observed}   <- counts as evidence')
    print(f'  archetypes           {archetypes}   <- coverage only, never cited as proof')
    if observed == 0:
        print('\n  NOTE: no observed records yet. Recommendations will run, but every')
        print('        bundle will be flagged low-evidence until curators add real ones.')
        print('        See intelligence/seed/README.md for the workflow.')
    conn.close()


if __name__ == '__main__':
    main()
