"""FastAPI backend for ValWithProof.

    uvicorn api.main:app --reload --port 8000

The index is loaded ONCE at startup (~2s, ~90 MB resident) and reused for every
request. Loading it per request would make each validation take seconds instead
of milliseconds, which is the single biggest performance mistake available here.
"""
from __future__ import annotations

import math
import os
import re
import uuid
from collections import OrderedDict
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

import config
from vwp.pdf import build_pdf
from vwp.pipeline import ValidationPipeline

# The pipeline object and a bounded cache of generated reports.
STATE: dict[str, Any] = {"pipeline": None, "error": None}
CACHE: "OrderedDict[str, Any]" = OrderedDict()
CACHE_MAX = 40


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        STATE["pipeline"] = ValidationPipeline(verbose=False)
        meta = STATE["pipeline"].index.meta
        print(f"[valwithproof] index ready: {meta.get('n_records'):,} records "
              f"via {meta.get('model_name')}")
    except Exception as exc:                      # noqa: BLE001
        # Do not crash the server - surface a usable message on /api/health so
        # the frontend can tell the user to run the pipeline.
        STATE["error"] = str(exc)
        print(f"[valwithproof] index NOT loaded: {exc}")
    yield
    CACHE.clear()


app = FastAPI(title="ValWithProof API", version="1.0.0", lifespan=lifespan)

# Origins come from the environment in production. Vercel gives every branch
# its own preview URL, so the deployed frontend's origin is not knowable at
# build time and has to be injected.
_origins = [o.strip() for o in os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    # Regex covers Vercel preview deployments (*.vercel.app) without having to
    # add each one by hand. Tighten to your own project prefix if you prefer.
    allow_origin_regex=os.environ.get("CORS_ORIGIN_REGEX",
                                      r"https://.*\.vercel\.app"),
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


# ------------------------------------------------------------ serialization
def clean(obj: Any) -> Any:
    """Make anything JSON-safe.

    NaN and Infinity are valid Python floats but NOT valid JSON - json.dumps
    emits bare `NaN`, which JSON.parse in the browser rejects outright. Since
    missing values are expected throughout this dataset, every float has to go
    through here.
    """
    if obj is None:
        return None
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating, float)):
        f = float(obj)
        return None if (math.isnan(f) or math.isinf(f)) else f
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    if isinstance(obj, (np.ndarray,)):
        return [clean(x) for x in obj.tolist()]
    if isinstance(obj, dict):
        return {str(k): clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple, set)):
        return [clean(x) for x in obj]
    if isinstance(obj, pd.Timestamp):
        return obj.isoformat()
    if obj is pd.NaT:
        return None
    return obj


COMPARABLE_COLS = ["record_id", "startup_name", "similarity", "description",
                   "industry", "sub_industry", "country", "city",
                   "founded_year", "evidence_year", "funding", "valuation",
                   "exit_price", "investors", "status", "business_model",
                   "is_tech_product", "record_type",
                   # demand layer - lets the table show user reception per row
                   "demand_rating", "demand_reviews", "demand_comments",
                   "source"]


def serialize(model, report_id: str) -> dict:
    df = model.comparables.copy()
    for col in COMPARABLE_COLS:
        if col not in df.columns:
            df[col] = None
    rows = df[COMPARABLE_COLS].where(pd.notna(df[COMPARABLE_COLS]), None)

    return clean({
        "report_id": report_id,
        "generated_on": model.generated_on,
        "idea": model.idea.to_dict(),
        "score": model.score.to_dict(),
        "stats": model.stats.to_dict(),
        "comparables": rows.to_dict(orient="records"),
        "opportunity": model.opportunity,
        "risks": model.risks,
        "next_steps": model.next_steps,
        "limitations": model.limitations,
        # Derived guidance rather than retrieved evidence - the frontend
        # labels them as such, and their caveats are already inside
        # `limitations` above.
        "personas": [p.to_dict() for p in model.personas],
        "buyer_user_note": model.buyer_user_note,
        "pricing": model.pricing.to_dict() if model.pricing else None,
        "index": model.index_meta,
        "pdf_url": f"/api/report/{report_id}.pdf",
    })


# -------------------------------------------------------------- schemas
class ValidateRequest(BaseModel):
    idea: str = Field(..., min_length=3, max_length=2000,
                      description="The startup idea, in plain English")
    top_k: int = Field(default=config.TOP_K, ge=5, le=200,
                       description="How many comparables to retrieve")


# ------------------------------------------------------------- endpoints
def _pipeline() -> ValidationPipeline:
    pipe = STATE.get("pipeline")
    if pipe is None:
        raise HTTPException(
            status_code=503,
            detail=(f"Knowledge base not loaded: {STATE.get('error')}. "
                    f"Run `python run_pipeline.py` first."))
    return pipe


@app.get("/api/health")
def health() -> dict:
    pipe = STATE.get("pipeline")
    if pipe is None:
        return {"status": "not_ready", "error": STATE.get("error"),
                "hint": "Run `python run_pipeline.py` to build the index."}
    meta = pipe.index.meta
    return {
        "status": "ready",
        "records": meta.get("n_records"),
        "backend": meta.get("backend"),
        "model": meta.get("model_name"),
        "search": meta.get("search"),
        "bands": pipe.index.bands(),
        # The frontend shows a banner when the weaker fallback is in use.
        "is_fallback_embedding": meta.get("backend") == "tfidf-svd",
    }


@app.get("/api/examples")
def examples() -> dict:
    return {"examples": [
        "AI platform that helps small restaurants predict food demand and "
        "reduce food waste.",
        "Payments infrastructure API for online marketplaces.",
        "Carbon accounting software for mid-sized manufacturers.",
        "A telehealth service connecting rural patients with specialists.",
        "Developer tool that turns API docs into runnable test suites.",
    ]}


@app.post("/api/validate")
def validate(req: ValidateRequest) -> dict:
    pipe = _pipeline()
    idea = req.idea.strip()
    if not idea:
        raise HTTPException(status_code=422, detail="Idea text is empty.")

    try:
        model = pipe.validate(idea, top_k=req.top_k)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    report_id = uuid.uuid4().hex[:12]
    CACHE[report_id] = {"model": model, "pdf": None}
    while len(CACHE) > CACHE_MAX:
        CACHE.popitem(last=False)

    # Every section ships in full — there are no plans, quotas or locked
    # sections. The report is the product.
    return serialize(model, report_id)


@app.get("/api/report/{report_id}.pdf")
def report_pdf(report_id: str):
    """Render the PDF on demand.

    Deliberately lazy: most sessions never download the PDF, so building it
    inside /api/validate would add ~0.4s to every request for nothing.
    """
    if not re.fullmatch(r"[0-9a-f]{6,32}", report_id):
        raise HTTPException(status_code=400, detail="Invalid report id.")
    entry = CACHE.get(report_id)
    if entry is None:
        raise HTTPException(
            status_code=404,
            detail="Report expired or not found. Re-run the validation.")

    if entry["pdf"] is None or not Path(entry["pdf"]).exists():
        slug = re.sub(r"[^a-z0-9]+", "-",
                      entry["model"].idea.raw_idea.lower())[:44].strip("-")
        path = config.REPORT_DIR / f"valwithproof-{slug or 'idea'}-{report_id}.pdf"
        build_pdf(entry["model"], path)
        entry["pdf"] = str(path)

    CACHE.move_to_end(report_id)
    return FileResponse(entry["pdf"], media_type="application/pdf",
                        filename=Path(entry["pdf"]).name)
