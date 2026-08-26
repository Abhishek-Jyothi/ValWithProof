#!/usr/bin/env python3
"""Pipeline entry point.

Contract: one JSON object on stdin, one JSON object on stdout.

  {"op": "analyze", "brief": {...}}
  {"op": "rank",    "brief": {...}, "mentors": [...], "window": [9,22], "limit": 4}
  {"op": "match",   "brief": {...}, "mentors": [...], "window": [9,22]}   # analyze + rank
  {"op": "health"}

Every response carries {"ok": bool}. Errors return ok:false with a message
rather than a traceback, so the Node layer can surface something useful.

Run `python3 pipeline/run.py --selftest` to exercise it without the server.
"""

import json
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from analyze import analyze          # noqa: E402
from score import rank               # noqa: E402

VERSION = "1.0.0"


def force_utf8():
    """Make the three standard streams speak UTF-8, whatever the OS thinks.

    The contract at the top of this file says "one JSON object on stdout", and
    JSON is UTF-8 by definition. Python does not agree by default: when stdout
    is a PIPE rather than a console — which is exactly how server/pipeline.js
    runs this — CPython encodes it with the *locale* encoding. On a Windows
    machine that is cp1252, and cp1252 cannot represent most of what this
    pipeline actually emits.

    That is not hypothetical. score.py builds its `why` lines with '·' and
    prefixes a caution with '⚠' (U+26A0), and analyze.py passes a founder's own
    words straight through, so '₹' arrives the moment somebody types an Indian
    revenue figure. Any one of them raised:

        UnicodeEncodeError: 'charmap' codec can't encode character '\\u26a0'

    from inside json.dump's fp.write — *after* it had already written the first
    few kilobytes of the object. So the founder saw a match run to completion
    and then die: half an object on stdout, a traceback on stderr, exit 1, and
    the Node bridge reporting "pipeline exited 1" with no clue that the analysis
    itself had been fine all along.

    reconfigure() is the whole fix, and it has to happen before anything is read
    or written. Wrapped because a stream that is not a TextIOWrapper — a
    redirected StringIO under a test harness, a detached stdin — has no such
    method, and losing the ability to run under a test harness would be a poor
    trade for a Windows fix.
    """
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass


def handle(req):
    op = req.get("op", "match")

    if op == "health":
        return {"ok": True, "version": VERSION, "python": sys.version.split()[0]}

    if op == "analyze":
        return {"ok": True, **analyze(req.get("brief") or {})}

    if op == "rank":
        brief = req.get("brief") or {}
        window = req.get("window") or brief.get("win") or [9, 22]
        return {
            "ok": True,
            "ranked": rank(req.get("mentors") or [], brief, window,
                           req.get("tzOffset", 5.5), req.get("limit", 4)),
        }

    if op == "match":
        out = analyze(req.get("brief") or {})
        brief = out["brief"]
        window = req.get("window") or brief.get("win") or [9, 22]
        out["ranked"] = rank(req.get("mentors") or [], brief, window,
                             req.get("tzOffset", 5.5), req.get("limit", 4))
        out["ok"] = True
        return out

    return {"ok": False, "error": f"unknown op: {op!r}"}


def selftest():
    mentors = [{
        "id": "m1", "band": "10–14 yrs", "years": 12, "sessions": 300,
        "revenue": "$1M – $10M", "revenueVerified": True, "idVerified": True,
        "linkedinVerified": True, "companyVerified": True, "analysis": 4.7,
        "completion": 98, "onTime": 97, "cancels12mo": 1, "replyHrs": 3,
        "langs": ["English"], "geos": ["India"], "domains": ["B2B SaaS"],
        "stages": ["MVP live"],
        "expertise": ["Pricing & packaging", "Go-to-market strategy"],
        "avail": {"2026-08-04": [4, 5, 10], "2026-08-05": [4, 9]},
    }]
    brief = {"idea": "We built a B2B SaaS invoicing tool for Indian SMBs. "
                     "MVP is live with 40 paying customers and ₹7,20,000 MRR. "
                     "Stuck on pricing — should we charge per seat or per invoice?"}

    out = handle({"op": "match", "brief": brief, "mentors": mentors, "window": [9, 22]})
    a = out["analysis"]
    checks = [
        ("ok", out["ok"] is True),
        ("domain inferred B2B SaaS", out["brief"]["domain"] == "B2B SaaS"),
        ("pricing topic detected", "Pricing & packaging" in out["brief"]["challenges"]),
        ("geo inferred India", out["brief"]["geo"] == "India"),
        ("traction picked up", bool(a["traction"])),
        ("quality scored", 0 <= a["briefQuality"] <= 100),
        ("mentor ranked", out["ranked"] and out["ranked"][0]["mentorId"] == "m1"),
        ("score in range", 0 <= out["ranked"][0]["total"] <= 100),
        ("breakdown sums to total",
         abs(sum(p[1] for p in out["ranked"][0]["parts"]) - out["ranked"][0]["total"]) <= 8),
        ("why lines present", len(out["ranked"][0]["why"]) >= 4),
    ]
    bad = [n for n, c in checks if not c]
    for name, cond in checks:
        print(f"{'✅' if cond else '❌'} {name}")
    print(f"\ninferred: domain={out['brief']['domain']} stage={out['brief']['stage']} "
          f"geo={out['brief']['geo']}")
    print(f"topics: {out['brief']['challenges']}")
    print(f"quality: {a['briefQuality']}/100  traction: {a['traction']}")
    print(f"fit: {out['ranked'][0]['total']}  parts: {out['ranked'][0]['parts']}")
    print(f"\n{len(checks) - len(bad)}/{len(checks)} checks passed")
    return 1 if bad else 0


def emit(res):
    """Put one JSON object on stdout, or die trying — but never halfway.

    Serialised to a string FIRST and written in one call. json.dump writes in
    chunks straight to the stream, so anything that goes wrong partway leaves a
    truncated object on stdout that the Node side reports as "invalid JSON" — a
    description of the wreckage rather than of the fault. A string that failed
    to build is never written at all, and one that built is written whole.

    Two fallbacks under it, because this function is the last thing standing
    between a failure and a founder looking at a stack trace:

      * an object that will not serialise at all still produces a valid error
        object, so the client gets a sentence instead of a parse failure;
      * a stream that still refuses UTF-8 after force_utf8 — a genuinely exotic
        console — gets the same object with the non-ASCII escaped as \\uXXXX.
        Uglier on the wire, identical after JSON.parse.
    """
    try:
        body = json.dumps(res, ensure_ascii=False)
    except (TypeError, ValueError) as e:
        body = json.dumps({"ok": False, "error": f"result is not serialisable: {e}"})

    try:
        sys.stdout.write(body + "\n")
        sys.stdout.flush()
    except UnicodeEncodeError:
        sys.stdout.write(json.dumps(res, ensure_ascii=True) + "\n")
        sys.stdout.flush()


def main():
    force_utf8()
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    try:
        raw = sys.stdin.read()
        req = json.loads(raw) if raw.strip() else {}
        res = handle(req)
    except json.JSONDecodeError as e:
        res = {"ok": False, "error": f"invalid JSON on stdin: {e}"}
    except Exception as e:  # noqa: BLE001 — the boundary must not leak a traceback
        res = {"ok": False, "error": f"{type(e).__name__}: {e}"}
    emit(res)


if __name__ == "__main__":
    main()
