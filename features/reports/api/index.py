"""Vercel serverless entrypoint.

This module is the one and only entrypoint, pinned by `tool.vercel.entrypoint`
in pyproject.toml. The FastAPI framework preset routes every path straight to
the ASGI app below, with the original path intact.

Do NOT add a catch-all rewrite to vercel.json to "route traffic here". A
rewrite REPLACES the path before the function sees it, so FastAPI would receive
"/api/index" for every request and return {"detail":"Not Found"} for all of
them. That pattern belongs to the older model where each api/*.py was its own
function; it is actively wrong under the preset.

Everything real lives in api/main.py, unchanged, and still runs under
`uvicorn api.main:app` locally and on Render. The only thing this file adds is
the cold-start step Vercel needs: fetching the index into /tmp, because the
function filesystem is read-only and the index (~190 MB) does not fit in the
250 MB bundle.

Cold start, honestly
--------------------
The first request to a new instance pays for the index download (~190 MB from
Supabase Storage) plus the load. Subsequent requests to that instance pay
nothing - /tmp persists for the instance's lifetime, and the pipeline is held
in module state exactly as it is on Render.

That is a real cost that Render does not have, and it is the price of this
deployment target. Two things make it tolerable:

  - The fetch is idempotent and checksum-guarded, so a warm instance re-running
    this does no work.
  - Vercel's Fluid Compute keeps instances alive far longer than classic
    Lambda, so cold starts are occasional rather than routine.

If cold starts turn out to be a real complaint in production, the fix is not to
tune this file - it is to move retrieval into Supabase pgvector so there is no
index to fetch at all. See VERCEL.md.
"""
from __future__ import annotations

import os
from pathlib import Path

# Point the whole application at /tmp BEFORE importing config, which resolves
# these once at import time. Vercel sets VERCEL=1 in every function runtime.
if os.environ.get("VERCEL"):
    os.environ.setdefault("VWP_DATA_ROOT", "/tmp/vwp")
    os.environ.setdefault("VWP_REPORT_DIR", "/tmp/vwp/reports")
    Path("/tmp/vwp/reports").mkdir(parents=True, exist_ok=True)

    # Fetch before importing api.main: the FastAPI lifespan handler builds the
    # pipeline, which reads the index off disk, so the files have to be there
    # first. Failures are deliberately NOT swallowed here - api.main's own
    # lifespan catches them and surfaces the message on /api/health, which is
    # far more useful than a function that 500s with no explanation.
    try:
        from scripts.fetch_index import fetch
        fetch(Path("/tmp/vwp"))
    except Exception as exc:                          # noqa: BLE001
        print(f"[valwithproof] index fetch failed: {exc}", flush=True)

from api.main import app                              # noqa: E402

__all__ = ["app"]
