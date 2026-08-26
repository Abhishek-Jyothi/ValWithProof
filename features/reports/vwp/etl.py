"""Build the unified startup knowledge base from the raw Kaggle CSVs.

Design note: we do NOT concatenate the CSVs. Each source is parsed by its own
adapter into StartupRecord objects, then merged with name-level dedup that
*enriches* rather than discards - a company present in both the YC directory
and the unicorn list should end up with both its description and its valuation.
"""
from __future__ import annotations
import gzip
import json
import sys
from pathlib import Path

import pickle

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import config
from vwp.schema import ALL_FIELDS
from vwp.sources import ADAPTERS
from vwp.taxonomy import batch_product_signal
from vwp.sources.base import norm_key

# Trust order for conflicting scalar values: earlier = more trusted.
#
# This list also decides which record becomes the BASE in dedup - the first
# occurrence of a name wins and later ones merge into it - so ordering is not
# cosmetic. The rule applied here: sources that were hand-curated or carry
# disclosed figures rank above broad scrapes, and the v3 evidence layers rank
# LAST on purpose. A layoff row knows one true thing about a company and
# almost nothing else; it should enrich a Crunchbase record with a distress
# flag, never replace it and lose the description.
SOURCE_TRUST = [
    "Y Combinator Company Directory",
    "Y Combinator Directory (through S2025)",   # v3: outcomes + 2025 batches
    "Y Combinator Recent Batches",              # v3: long-form YC text
    "Seed-DB / YC Funding Detail",
    "Crunchbase Company Funding",      # disclosed amounts + real outcomes
    "Crunchbase Acquisitions",         # exit evidence
    "Unicorn List (with founding years)",       # v3: founded year + raised
    "CB Insights Unicorn List",
    "Top 100 SaaS Companies 2025",              # v3: ARR
    "Largest US Venture Deals 2023",            # v3: disclosed 2023 rounds
    "Emerging Unicorn Watchlist",               # v3: sub-$1B valuations
    "Big Tech Acquisitions 1988-2021",          # v3: exit prices
    "Indian Startup Funding Rounds",            # v3: disclosed round sizes
    "Crunchbase Company Directory",    # broad text coverage
    "Product Hunt Launches",           # demand evidence
    "Global Startup Directory (96k)",           # v3: broad global text
    "Kaggle Startup Directory (42k)",
    "Clutch AI Service Companies",
    "Startup Failure Post-Mortems",             # v3: 47 curated autopsies
    "Shark Tank Pitches",                       # v3: pitch verdicts
    "Layoff Trackers 2020-2026",                # v3: distress only
]


def _trust(rec) -> int:
    try:
        return SOURCE_TRUST.index(rec.source)
    except ValueError:
        return 99


PARTS_DIR = config.DATA_DIR / "parts"


def _is_multi(spec) -> bool:
    """A source declared as a list arrived as several overlapping exports."""
    return isinstance(spec, (list, tuple))


def _resolve(spec, raw_root: Path) -> list[Path]:
    """Normalize a SOURCES entry to a list of concrete paths.

    Entries are either relative to raw_root (the archive folders) or already
    absolute (the v3 datasets folder, resolved in config). `Path(root) / p`
    returns p unchanged when p is absolute, so both cases go through the same
    expression without a branch.
    """
    items = spec if _is_multi(spec) else [spec]
    return [Path(raw_root) / Path(p) for p in items]


def stage_one(key: str, raw_root: Path | None = None, verbose: bool = True) -> int:
    """Parse ONE source and cache it to data/parts/<key>.pkl.

    The knowledge base spans ~250k records across nine sources, which is more
    than fits comfortably in a single pass. Staging makes the build resumable
    and means changing one adapter re-parses one source instead of all nine.
    """
    PARTS_DIR.mkdir(parents=True, exist_ok=True)
    raw_root = Path(raw_root or config.RAW_ROOT)
    paths = _resolve(config.SOURCES[key], raw_root)
    missing = [p for p in paths if not p.exists()]
    if len(missing) == len(paths):
        raise FileNotFoundError(f"missing source file(s): "
                                f"{', '.join(str(m) for m in missing)}")
    if missing and verbose:
        # A multi-file source survives losing some of its exports; say which,
        # so a partial load is never mistaken for a complete one.
        print(f"  ! {key}: {len(missing)} of {len(paths)} files missing, "
              f"loading the rest ({missing[0].name}, ...)")
    paths = [p for p in paths if p.exists()]
    loader = ADAPTERS[key]
    if key == "yc_companies":
        recs = loader(paths[0],
                      industries_path=raw_root / config.YC_INDUSTRIES,
                      tags_path=raw_root / config.YC_TAGS,
                      regions_path=raw_root / config.YC_REGIONS)
    else:
        recs = loader(paths if _is_multi(config.SOURCES[key]) else paths[0])
    with open(PARTS_DIR / f"{key}.pkl", "wb") as fh:
        pickle.dump(recs, fh, protocol=pickle.HIGHEST_PROTOCOL)
    if verbose:
        print(f"  staged {key}: {len(recs):,} records")
    return len(recs)


def load_staged(verbose: bool = True) -> tuple[list, dict]:
    """Read every staged part back. Errors loudly on a missing stage rather
    than silently building a knowledge base with a source missing."""
    records, per_source, missing = [], {}, []
    for key in config.SOURCES:
        f = PARTS_DIR / f"{key}.pkl"
        if not f.exists():
            missing.append(key)
            continue
        with open(f, "rb") as fh:
            recs = pickle.load(fh)
        per_source[key] = len(recs)
        records.extend(recs)
        if verbose:
            print(f"  {key:>24}: {len(recs):>7,}")
    if missing:
        raise FileNotFoundError(
            f"Not staged yet: {', '.join(missing)}. "
            f"Run: python vwp/etl.py --stage <key>")
    return records, per_source


def load_all(raw_root: Path | None = None, verbose: bool = True) -> tuple[list, dict]:
    raw_root = Path(raw_root or config.RAW_ROOT)
    per_source, records = {}, []

    for key, rel in config.SOURCES.items():
        paths = [p for p in _resolve(rel, raw_root) if p.exists()]
        if not paths:
            if verbose:
                print(f"  ! missing, skipped: {key}")
            per_source[key] = 0
            continue
        loader = ADAPTERS[key]
        if key == "yc_companies":
            recs = loader(paths[0],
                          industries_path=raw_root / config.YC_INDUSTRIES,
                          tags_path=raw_root / config.YC_TAGS,
                          regions_path=raw_root / config.YC_REGIONS)
        else:
            recs = loader(paths if _is_multi(rel) else paths[0])
        per_source[key] = len(recs)
        records.extend(recs)
        if verbose:
            print(f"  {key:>14}: {len(recs):>6,} records")
    return records, per_source


def _merge_into(base, other):
    """Fill base's empty fields from other; keep the more trusted scalar."""
    # funding_signal is tri-state: a True from any source wins, since knowing
    # one source recorded a raise beats another source not knowing.
    if other.funding_signal is True:
        base.funding_signal = True
    elif base.funding_signal is None and other.funding_signal is not None:
        base.funding_signal = other.funding_signal

    # distress_signal follows the same rule and for the same reason: the
    # layoff trackers list only companies that HAD layoffs, so a True is
    # positive knowledge while a None is merely absence of a record.
    if other.distress_signal is True:
        base.distress_signal = True
    elif base.distress_signal is None and other.distress_signal is not None:
        base.distress_signal = other.distress_signal

    # A recorded outcome beats no recorded outcome. Note this is NOT
    # "True wins": a rejected pitch is real evidence and must not be
    # overwritten by a later record that simply has nothing to say.
    if base.pitch_outcome is None and other.pitch_outcome is not None:
        base.pitch_outcome = other.pitch_outcome

    # A confirmed death outranks any other status, whichever source is more
    # trusted overall - a directory listing a dead company as 'operating' is
    # stale, not authoritative.
    if other.status == "Dead":
        base.status = "Dead"

    for f in ("description", "industry", "sub_industry", "country", "city",
              "founded_year", "funding", "valuation", "status",
              "business_model", "evidence_year", "exit_price",
              "demand_rating", "demand_reviews", "demand_comments",
              "layoff_count", "layoff_year", "failure_reason", "pitch_ask",
              "revenue"):
        bv, ov = getattr(base, f), getattr(other, f)
        empty = bv is None or bv == "" or bv == "Unknown"
        if empty and ov not in (None, "", "Unknown"):
            setattr(base, f, ov)
    if other.investors:
        merged = list(dict.fromkeys(base.investors + other.investors))
        base.investors = merged[:15]
    # Longest text blob wins - more signal for the embedder.
    if other.text_blob and len(other.text_blob) > len(base.text_blob or ""):
        base.text_blob = other.text_blob
    if other.source not in base.source:
        base.source = f"{base.source} + {other.source}"
    if base.record_type == "agency" and other.record_type == "startup":
        base.record_type = "startup"
    return base


def dedup(records: list, verbose: bool = True) -> list:
    """Merge records that refer to the same company.

    Key = normalized name. Deliberately conservative: no fuzzy matching, since
    'Bolt' the payments company and 'Bolt' the ride-hailing company are
    genuinely different and a fuzzy join would silently fuse them.
    """
    # Sorted DESCENDING by trust, in place, because the loop below consumes
    # from the tail with pop(). Least trusted first in the list means the most
    # trusted record is popped first and becomes the base for its name, which
    # is the same ordering the previous forward iteration produced. Getting
    # this backwards would silently make a layoff row outrank Y Combinator.
    records.sort(key=_trust, reverse=True)
    by_key: dict[str, object] = {}
    collapsed = 0
    # Consumed from the tail so merged-away duplicates become collectable as
    # we go rather than all at once at the end.
    while records:
        r = records.pop()
        k = norm_key(r.startup_name)
        if not k:
            continue
        if k in by_key:
            _merge_into(by_key[k], r)
            collapsed += 1
        else:
            by_key[k] = r
    if verbose:
        print(f"  deduped: {collapsed:,} duplicate names merged")
    return list(by_key.values())


# Records converted to rows per batch. See to_frame.
FRAME_CHUNK = 40_000


def to_frame(records: list, consume: bool = True) -> pd.DataFrame:
    """Records -> DataFrame, without ever holding both in full.

    The obvious `pd.DataFrame([r.to_dict() for r in records])` builds a
    complete second copy of a ~300k-record corpus as dicts while the original
    objects are all still referenced, then a third as the frame. That peaked
    high enough to be OOM-killed on a 4 GB machine once v3 pushed the corpus
    past 300k.

    Here the list is consumed from the tail in batches: each batch becomes a
    small frame and its source objects are released immediately, so peak
    memory is one batch plus the frames built so far rather than three full
    copies. `consume=False` preserves the caller's list for callers that still
    need it.
    """
    if not consume:
        records = list(records)
    frames = []
    while records:
        batch = records[-FRAME_CHUNK:]
        del records[-FRAME_CHUNK:]
        frames.append(pd.DataFrame([r.to_dict() for r in batch]))
        del batch
    if not frames:
        return pd.DataFrame(columns=ALL_FIELDS)
    df = pd.concat(frames, ignore_index=True)
    del frames
    for c in ALL_FIELDS:
        if c not in df.columns:
            df[c] = None
    return df[ALL_FIELDS]


def quality_report(df: pd.DataFrame, per_source: dict) -> dict:
    """Computed over the stats frame (STATS_COLS), not the full corpus."""
    fill = {c: round(float(df[c].notna().mean() * 100), 1) for c in df.columns}
    return {
        "total_records": int(len(df)),
        "records_per_raw_source": per_source,
        "records_by_merged_source": df["source"].value_counts().head(15).to_dict(),
        "field_fill_rate_pct": fill,
        "record_types": df["record_type"].value_counts().to_dict(),
        "with_demand_signal": int(df["demand_rating"].notna().sum()),
        "with_exit_price": int(df["exit_price"].notna().sum()),
        # --- v3 evidence layers ---
        "with_distress_signal": int((df["distress_signal"] == True).sum()),
        "with_layoff_count": int(df["layoff_count"].notna().sum()),
        "with_failure_reason": int(df["failure_reason"].notna().sum()),
        "with_pitch_outcome": int(df["pitch_outcome"].notna().sum()),
        "pitches_funded": int((df["pitch_outcome"] == True).sum()),
        "pitches_rejected": int((df["pitch_outcome"] == False).sum()),
        "with_revenue": int(df["revenue"].notna().sum()),
        "with_funding_amount": int(df["funding"].notna().sum()),
        "with_known_funding_status": int(df["funding_signal"].notna().sum()),
        "with_positive_funding_signal": int((df["funding_signal"] == True).sum()),
        "with_valuation": int(df["valuation"].notna().sum()),
        "tech_product_records": int((df["is_tech_product"] == True).sum()),
        "non_product_records": int((df["is_tech_product"] == False).sum()),
        "with_year": int(df["evidence_year"].notna().sum()),
        # Every row that reaches the knowledge base has embeddable text - a
        # row without it is filtered out in _finalize - so this equals the
        # record count by construction rather than being counted again.
        "with_embeddable_text": int(len(df)),
        "status_distribution": df["status"].value_counts().to_dict(),
        "top_industries": df["industry"].value_counts().head(20).to_dict(),
        "top_countries": df["country"].value_counts().head(10).to_dict(),
    }


def _finalize(df: pd.DataFrame) -> pd.DataFrame:
    """Row filtering and the product-company flag, applied to one batch.

    Batch-safe by construction: every operation here is per-row, so running it
    on 40k rows at a time gives exactly the result of running it on all 280k.
    """
    df = df[df["text_blob"].notna() & (df["text_blob"].str.len() > 15)]
    if df.empty:
        return df

    # Curated sources contain only technology companies by construction; the
    # open directory needs the text-based check.
    #
    # An adapter that already KNOWS the answer wins over both. Product Hunt
    # rows are products by definition, and the Shark Tank adapter deliberately
    # declines to answer so that its consumer-goods pitches are judged on
    # their text like any other record. This previously overwrote every
    # adapter's value unconditionally, which silently discarded that.
    curated = df["source"].str.contains(
        "Y Combinator|Unicorn|Clutch|Seed-DB|SaaS", regex=True, na=False)
    inferred = curated | pd.Series(
        batch_product_signal(df["text_blob"].tolist()), index=df.index)
    explicit = df["is_tech_product"].map(
        {True: True, False: False, "True": True, "False": False})
    df = df.copy()
    df["is_tech_product"] = explicit.where(explicit.notna(), inferred).astype(bool)
    return df


# Columns the quality report needs. Everything else - notably text_blob,
# description and overview - is long free text that is written straight to
# disk and never counted, so it is dropped from the stats frame rather than
# held in memory a second time.
STATS_COLS = [c for c in ALL_FIELDS if c not in
              ("text_blob", "description", "investors")]


def _write_kb(records: list, verbose: bool = True) -> tuple[int, pd.DataFrame]:
    """Stream the deduped records to the knowledge-base CSV.

    Written in batches through a single open handle rather than as one
    DataFrame.to_csv. Materializing the whole corpus as a frame needed the
    record objects, an equal-sized pile of dicts and the frame itself alive at
    the same moment, which was survivable at 45k records and is not at 280k -
    the v3 build was OOM-killed here before this was streamed.

    A single gzip stream is produced, so the file stays readable with a plain
    `zcat data/knowledge_base.csv.gz | head` and with pd.read_csv.
    """
    gz = str(config.KB_CSV).endswith(".gz")
    # compresslevel 1, not the default 9. The file is read back by pandas on
    # every index build and never shipped anywhere, so decompression speed and
    # build time matter and the last few MB of ratio do not.
    opener = (lambda: gzip.open(config.KB_CSV, "wt", encoding="utf-8",
                                newline="", compresslevel=1)) if gz else (
              lambda: open(config.KB_CSV, "w", encoding="utf-8", newline=""))
    total = len(records)
    written, first = 0, True
    # Stats are accumulated as the batches go past. The alternative - write the
    # file, then read all 280k rows back to count them - cost more than the
    # rest of the merge put together for numbers we already had in hand.
    stats: list[pd.DataFrame] = []
    with opener() as fh:
        while records:
            batch = records[-FRAME_CHUNK:]
            del records[-FRAME_CHUNK:]
            df = _finalize(to_frame(batch))
            if not df.empty:
                df.to_csv(fh, index=False, header=first)
                written += len(df)
                first = False
                stats.append(df[STATS_COLS].copy())
            del df
            if verbose:
                print(f"    ... {written:,} written "
                      f"({total - len(records):,}/{total:,} processed)",
                      flush=True)
    if verbose:
        print(f"  wrote {written:,} records -> {config.KB_CSV.name}")
    return written, (pd.concat(stats, ignore_index=True) if stats
                     else pd.DataFrame(columns=STATS_COLS))


def _read_kb(verbose: bool = True) -> pd.DataFrame:
    """Read the knowledge base back for the quality report.

    Reading the finished file is cheaper than keeping the build's frame alive,
    and it double-checks that what was written is parseable.
    """
    df = pd.read_csv(config.KB_CSV, low_memory=False)
    for c in ALL_FIELDS:
        if c not in df.columns:
            df[c] = None
    return df[ALL_FIELDS]


def _write_jsonl(verbose: bool = True) -> None:
    """Convenience export, streamed from the CSV rather than from memory."""
    with open(config.KB_JSONL, "w", encoding="utf-8") as out:
        for chunk in pd.read_csv(config.KB_CSV, low_memory=False,
                                 chunksize=FRAME_CHUNK):
            for rec in chunk.to_dict(orient="records"):
                out.write(json.dumps({k: (None if pd.isna(v) else v)
                                      for k, v in rec.items()}) + "\n")
    if verbose:
        print(f"  wrote {config.KB_JSONL.name}")


def build(raw_root=None, verbose=True, staged=False,
          write_jsonl: bool = False) -> pd.DataFrame:
    if verbose:
        print("Loading sources..." if not staged else "Loading staged parts...")
    records, per_source = (load_staged(verbose) if staged
                           else load_all(raw_root, verbose))
    if verbose:
        print(f"  raw total: {len(records):,}")
    records = dedup(records, verbose)
    n_written, df = _write_kb(records, verbose)   # consumes `records`
    if write_jsonl:
        _write_jsonl(verbose)
    qr = quality_report(df, per_source)
    config.KB_QUALITY.write_text(json.dumps(qr, indent=2, default=str))
    if verbose:
        print(f"\nKnowledge base: {len(df):,} records -> {config.KB_CSV.name}")
        print(f"  with funding amount: {qr['with_funding_amount']:,}")
        print(f"  known funding status:{qr['with_known_funding_status']:,}"
              f" (of which raised: {qr['with_positive_funding_signal']:,})")
        print(f"  with valuation:      {qr['with_valuation']:,}")
        print(f"  demand signal:       {qr['with_demand_signal']:,}")
        print(f"  exit prices:         {qr['with_exit_price']:,}")
        print(f"  distress signal:     {qr['with_distress_signal']:,}"
              f" (layoffs or shutdown on record)")
        print(f"  pitch outcomes:      {qr['with_pitch_outcome']:,}"
              f" (funded: {qr['pitches_funded']:,},"
              f" rejected: {qr['pitches_rejected']:,})")
        print(f"  revenue figures:     {qr['with_revenue']:,}")
        print(f"  tech products:       {qr['tech_product_records']:,}"
              f"  (non-product/local: {qr['non_product_records']:,})")
        print(f"  with year:           {qr['with_year']:,}")
    return df


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Build the startup knowledge base.")
    ap.add_argument("--stage", metavar="KEY",
                    help="parse one source into data/parts/ (or 'all')")
    ap.add_argument("--merge", action="store_true",
                    help="merge staged parts into the knowledge base")
    ap.add_argument("--jsonl", action="store_true",
                    help="also write the JSONL export (slow at this size)")
    args = ap.parse_args()

    if args.stage == "all":
        for k in config.SOURCES:
            stage_one(k)
    elif args.stage:
        stage_one(args.stage)
    elif args.merge:
        build(staged=True, write_jsonl=args.jsonl)
    else:
        build(write_jsonl=args.jsonl)
