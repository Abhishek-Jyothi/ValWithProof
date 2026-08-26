#!/usr/bin/env python3
"""Frontend/backend contract test.

Runs the API over real HTTP and asserts that every field the React components
read is actually present in the response. Contract drift between the two halves
is the bug class this project is most exposed to, and it is invisible to the
Python tests and to a screenshot alike - the UI just silently renders "--".

    python tests/test_api_contract.py
"""
from __future__ import annotations
import json
import re
import subprocess
import sys
import time
from pathlib import Path

import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

BASE = "http://127.0.0.1:8765"
results = []


def check(name, ok, detail=""):
    results.append((ok, name, detail))
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" - {detail}" if detail else ""))


def get(path):
    with urllib.request.urlopen(BASE + path, timeout=30) as r:
        return r.status, r.read(), r.headers


def post(path, payload):
    req = urllib.request.Request(
        BASE + path, data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, None


# Field paths each component depends on. Kept as literal strings so a rename on
# either side breaks this test loudly.
COMPONENT_FIELDS = {
    "ScorePanel": ["score.total", "score.band", "score.recommendation",
                   "score.confidence", "score.idea_too_vague",
                   "idea.confidence", "pdf_url", "generated_on"],
    "DemandPanel": ["stats.demand_products", "stats.demand_well_received",
                    "stats.demand_mean_rating", "stats.demand_total_reviews",
                    "stats.demand_total_comments"],
    "ScoreBreakdown": ["score.components[].key", "score.components[].label",
                       "score.components[].score", "score.components[].weight",
                       "score.components[].rationale",
                       "score.components[].contribution",
                       "score.components[].confidence"],
    "Interpretation": ["idea.industry", "idea.sub_industry",
                       "idea.industry_candidates", "idea.technology",
                       "idea.customer", "idea.customer_segments",
                       "idea.business_model", "idea.problem", "idea.keywords",
                       "idea.notes"],
    "EvidenceGrid": ["stats.corpus_comparables", "stats.corpus_direct",
                     "stats.corpus_size", "stats.top_similarity",
                     "stats.funded_count", "stats.funding_pool_size",
                     "stats.median_funding", "stats.disclosed_amount_count",
                     "stats.unicorn_count", "stats.valuation_known",
                     "stats.success_count", "stats.dead_count",
                     "stats.known_status", "stats.dominant_country",
                     "stats.band_thresholds", "stats.exit_priced_count",
                     "stats.median_exit_price", "stats.demand_products",
                     "stats.demand_well_received"],
    "ComparablesTable": ["comparables[].record_id", "comparables[].startup_name",
                         "comparables[].similarity", "comparables[].industry",
                         "comparables[].country", "comparables[].status",
                         "comparables[].funding", "comparables[].valuation",
                         "comparables[].description",
                         "comparables[].is_tech_product",
                         "comparables[].record_type",
                         "comparables[].demand_rating"],
    "NarrativeSection": ["opportunity", "risks", "next_steps", "limitations"],
    "HealthBanner": [],
}


def resolve(doc, path):
    """Resolve 'a.b[].c' against the payload; [] means 'first list element'."""
    cur = doc
    for part in path.split("."):
        if part.endswith("[]"):
            key = part[:-2]
            if not isinstance(cur, dict) or key not in cur:
                return False, f"missing key '{key}'"
            cur = cur[key]
            if not isinstance(cur, list):
                return False, f"'{key}' is not a list"
            if not cur:
                return False, f"'{key}' is empty"
            cur = cur[0]
        else:
            if not isinstance(cur, dict) or part not in cur:
                return False, f"missing key '{part}'"
            cur = cur[part]
    return True, cur


def main() -> int:
    print("=" * 66)
    print("ValWithProof - frontend/backend contract")
    print("=" * 66)

    print("\nStarting API on :8765 ...")
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "api.main:app",
         "--host", "127.0.0.1", "--port", "8765", "--log-level", "warning"],
        cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
    try:
        ready = False
        for _ in range(60):
            try:
                status, body, _ = get("/api/health")
                if status == 200 and json.loads(body).get("status") == "ready":
                    ready = True
                    break
            except Exception:
                time.sleep(1)
        check("API starts and reports ready", ready)
        if not ready:
            return 1

        print("\n1. Endpoints over real HTTP")
        status, body, _ = get("/api/health")
        health = json.loads(body)
        check("GET /api/health -> 200", status == 200)
        for key in ("status", "records", "backend", "model", "search",
                    "bands", "is_fallback_embedding"):
            check(f"health has '{key}'", key in health)

        status, body, _ = get("/api/examples")
        ex = json.loads(body)["examples"]
        check("GET /api/examples returns a list", isinstance(ex, list) and len(ex) >= 3,
              f"{len(ex)} examples")

        status, doc = post("/api/validate",
                           {"idea": "AI platform that helps small restaurants "
                                    "predict food demand and reduce food waste.",
                            "top_k": 50})
        check("POST /api/validate -> 200", status == 200)
        if doc is None:
            return 1

        print("\n2. Every field the React components read")
        for comp, paths in COMPONENT_FIELDS.items():
            missing = []
            for p in paths:
                ok, detail = resolve(doc, p)
                if not ok:
                    missing.append(f"{p} ({detail})")
            check(f"{comp}: {len(paths)} fields present",
                  not missing, "; ".join(missing))

        print("\n3. Types the UI assumes")
        check("score.total is a number", isinstance(doc["score"]["total"], (int, float)))
        check("score.components is a non-empty list",
              isinstance(doc["score"]["components"], list) and doc["score"]["components"])
        check("comparables is a list of the requested size",
              len(doc["comparables"]) == 50, f"{len(doc['comparables'])}")
        check("similarity values are floats in 0..1",
              all(isinstance(c["similarity"], (int, float)) and 0 <= c["similarity"] <= 1
                  for c in doc["comparables"]))
        check("band_thresholds has high and medium",
              {"high", "medium"} <= set(doc["stats"]["band_thresholds"]))
        check("demand_evidence is among the scored components",
              any(c["key"] == "demand_evidence"
                  for c in doc["score"]["components"]))
        check("idea_too_vague is a boolean the UI can branch on",
              isinstance(doc["score"]["idea_too_vague"], bool))
        check("record_id is unique per row (React key)",
              len({c["record_id"] for c in doc["comparables"]}) == len(doc["comparables"]))
        check("narrative sections are lists of strings",
              all(isinstance(doc[k], list) and all(isinstance(s, str) for s in doc[k])
                  for k in ("opportunity", "risks", "next_steps", "limitations")))

        print("\n4. JSON safety (NaN would break JSON.parse in the browser)")
        raw = json.dumps(doc)
        check("no bare NaN/Infinity in the payload",
              not re.search(r"\b(NaN|Infinity|-Infinity)\b", raw))
        nulls = sum(1 for c in doc["comparables"] if c["funding"] is None)
        check("missing numbers serialize as null, not NaN",
              nulls > 0 and "NaN" not in raw, f"{nulls} null funding values")

        print("\n5. PDF endpoint")
        status, body, headers = get(doc["pdf_url"])
        check("GET pdf_url -> 200", status == 200)
        check("content-type is application/pdf",
              headers.get("content-type") == "application/pdf")
        check("body is a real PDF", body[:5] == b"%PDF-", f"{len(body):,} bytes")

        print("\n6. Error handling the UI surfaces")
        code, _ = post("/api/validate", {"idea": "  "})
        check("blank idea -> 422", code == 422, f"got {code}")
        code, _ = post("/api/validate", {"idea": "ok", "top_k": 9999})
        check("out-of-range top_k -> 422", code == 422, f"got {code}")
        code, vague = post("/api/validate", {"idea": "socks"})
        check("a vague idea still returns 200 with the flag set",
              code == 200 and vague["score"]["idea_too_vague"] is True,
              f"got {code}")
        try:
            get("/api/report/deadbeefdead.pdf")
            code = 200
        except urllib.error.HTTPError as e:
            code = e.code
        check("unknown report id -> 404", code == 404, f"got {code}")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()

    n_fail = sum(1 for ok, _, _ in results if not ok)
    print("\n" + "=" * 66)
    print(f"{len(results) - n_fail}/{len(results)} checks passed")
    for ok, name, detail in results:
        if not ok:
            print(f"  FAILED: {name} - {detail}")
    print("=" * 66)
    return 1 if n_fail else 0


if __name__ == "__main__":
    sys.exit(main())
