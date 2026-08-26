#!/usr/bin/env python
"""
Upload the prebuilt search index to a private Supabase Storage bucket.

Why this exists
---------------
The index is ~243 MB across five files. That is too large for a normal git
repo (GitHub hard-rejects >100 MB), and Git LFS on the free tier gives about
four deploys a month before the bandwidth cap bites. Supabase Storage is
already part of the stack, so the index lives there and Render pulls it during
the build. See DEPLOYMENT.md §3.

The 50 MB problem
-----------------
Supabase's Free plan caps a single upload at 50 MB, and three of the five
files are over that. So anything above CHUNK_MB is split into numbered parts
and reassembled on the server by scripts/fetch_index.sh. The manifest records
the part list and a SHA-256 of the whole original file, so a truncated or
half-written download fails loudly at build time rather than producing a
service that boots and then returns nonsense.

Usage
-----
    cd valwithproof
    python scripts/upload_index.py            # upload what has changed
    python scripts/upload_index.py --force    # re-upload everything

Reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment or
from valwithproof/.env. The service-role key is required: the bucket is
private, and creating a bucket is not something the anon key may do.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from pathlib import Path

import httpx

try:
    from dotenv import load_dotenv
except ImportError:  # dotenv is optional; real env vars work fine without it
    load_dotenv = None

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
CACHE_DIR = DATA_DIR / "cache"

BUCKET = "index"

# 40 MB, comfortably under Supabase's 50 MB Free-plan ceiling. The headroom is
# deliberate: the limit applies to the encoded request body, not the raw file.
CHUNK_MB = 40
CHUNK_BYTES = CHUNK_MB * 1024 * 1024

# Paths are relative to valwithproof/, and both fetchers recreate them verbatim
# on the server. Keep these lists in step with:
#     scripts/fetch_index.py   SERVING_FILES   (Vercel, cold start -> /tmp)
#     scripts/fetch_index.sh                   (Render, build time)
#
# SERVING is what a deployed instance actually reads. It is the slim NumPy
# format from scripts/export_serving_index.py - no pickles, so nothing on the
# server has to import scikit-learn to deserialize an object graph.
SERVING_FILES = [
    "data/knowledge_base.serve.csv.gz",
    "data/cache/serving_meta.json",
    "data/cache/vocab.txt.gz",
    "data/cache/idf.npy",
    "data/cache/svd_components.npy",
    "data/cache/lexical_data.npy",
    "data/cache/lexical_indices.npy",
    "data/cache/lexical_indptr.npy",
    "data/cache/vectors.npy",
]

# The fitted sklearn/scipy objects. Nothing deployed can read these any more,
# but they are what export_serving_index.py regenerates the slim format FROM,
# so keeping a copy in the bucket means a rebuild is not required just to
# re-export. 105 MB. Pass --legacy to include them.
LEGACY_FILES = [
    "data/knowledge_base.csv.gz",
    "data/cache/lexical.npz",
    "data/cache/backend.pkl",
    "data/cache/record_ids.pkl",
    "data/cache/index_meta.json",
]

MANIFEST_NAME = "manifest.json"


def human(n: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024 or unit == "GB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024.0
    return f"{n:.1f} GB"


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def load_env() -> tuple[str, str]:
    if load_dotenv is not None:
        load_dotenv(PROJECT_ROOT / ".env")
    url = (os.getenv("SUPABASE_URL") or "").strip().rstrip("/")
    key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip()

    if not url or not key:
        sys.exit(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.\n"
            "Copy .env.example to .env and fill them in, or export them."
        )
    if "supabase.com/dashboard" in url:
        sys.exit(
            f"SUPABASE_URL looks like a dashboard link:\n  {url}\n"
            "Use the API URL instead: https://<project-ref>.supabase.co"
        )
    return url, key


def ensure_bucket(client: httpx.Client, url: str) -> None:
    """Create the private bucket if it isn't there. Idempotent."""
    r = client.get(f"{url}/storage/v1/bucket/{BUCKET}")
    if r.status_code == 200:
        if r.json().get("public"):
            print(
                f"  ! bucket '{BUCKET}' is PUBLIC. The index is your whole "
                f"dataset — make it private in the dashboard.",
                file=sys.stderr,
            )
        print(f"  bucket '{BUCKET}' exists")
        return

    r = client.post(
        f"{url}/storage/v1/bucket",
        json={"id": BUCKET, "name": BUCKET, "public": False},
    )
    if r.status_code not in (200, 201):
        sys.exit(f"could not create bucket: {r.status_code} {r.text}")
    print(f"  created private bucket '{BUCKET}'")


def upload_blob(client: httpx.Client, url: str, key: str, blob: bytes) -> None:
    """Upload one object, overwriting whatever is there."""
    r = client.post(
        f"{url}/storage/v1/object/{BUCKET}/{key}",
        content=blob,
        headers={"content-type": "application/octet-stream", "x-upsert": "true"},
    )
    if r.status_code not in (200, 201):
        sys.exit(f"upload failed for {key}: {r.status_code} {r.text}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "--force",
        action="store_true",
        help="re-upload every file even if the remote checksum already matches",
    )
    ap.add_argument(
        "--legacy",
        action="store_true",
        help="also upload the fitted sklearn/scipy artifacts (105 MB). Not "
             "readable by any deployed instance; useful only so that "
             "export_serving_index.py can be re-run from a fresh checkout.",
    )
    args = ap.parse_args()

    url, key = load_env()

    files = SERVING_FILES + (LEGACY_FILES if args.legacy else [])

    missing = [f for f in files if not (PROJECT_ROOT / f).exists()]
    if missing:
        sys.exit(
            "these index files are missing:\n  "
            + "\n  ".join(missing)
            + "\n\nBuild the index first:      python run_pipeline.py"
            + "\nThen export the slim format: "
              "python scripts/export_serving_index.py"
        )

    # Timeout is generous on purpose: a 40 MB part over a domestic uplink can
    # take a couple of minutes, and a spurious timeout mid-upload leaves a
    # partial object behind.
    client = httpx.Client(
        headers={"authorization": f"Bearer {key}"},
        timeout=httpx.Timeout(600.0, connect=30.0),
    )

    print(f"Supabase: {url}")
    ensure_bucket(client, url)

    # Reuse the previous manifest to skip files whose checksum is unchanged.
    previous: dict[str, dict] = {}
    if not args.force:
        r = client.get(f"{url}/storage/v1/object/{BUCKET}/{MANIFEST_NAME}")
        if r.status_code == 200:
            try:
                previous = {e["path"]: e for e in r.json()["files"]}
            except (ValueError, KeyError):
                previous = {}

    manifest: dict[str, object] = {"chunk_bytes": CHUNK_BYTES, "files": []}
    total_sent = 0

    for rel in files:
        path = PROJECT_ROOT / rel
        size = path.stat().st_size
        digest = sha256_of(path)
        n_parts = max(1, -(-size // CHUNK_BYTES))  # ceiling division

        entry = {"path": rel, "bytes": size, "sha256": digest, "parts": n_parts}

        prior = previous.get(rel)
        if prior and prior.get("sha256") == digest and prior.get("parts") == n_parts:
            print(f"  = {rel:38s} {human(size):>9s}  unchanged, skipped")
            manifest["files"].append(entry)
            continue

        label = f"{n_parts} parts" if n_parts > 1 else "single"
        print(f"  ↑ {rel:38s} {human(size):>9s}  {label}")

        with path.open("rb") as fh:
            for i in range(n_parts):
                blob = fh.read(CHUNK_BYTES)
                name = rel if n_parts == 1 else f"{rel}.part{i:03d}"
                upload_blob(client, url, name, blob)
                total_sent += len(blob)
                if n_parts > 1:
                    print(f"      part {i + 1}/{n_parts}  {human(len(blob))}")

        manifest["files"].append(entry)

    # The manifest goes up last. Until it does, the server keeps fetching the
    # previous known-good index rather than a half-uploaded new one.
    upload_blob(
        client, url, MANIFEST_NAME, json.dumps(manifest, indent=2).encode()
    )
    print(f"  ↑ {MANIFEST_NAME}")

    client.close()

    print(f"\nDone. {human(total_sent)} uploaded.")
    print("Render will fetch these at build time via scripts/fetch_index.sh.")


if __name__ == "__main__":
    main()
