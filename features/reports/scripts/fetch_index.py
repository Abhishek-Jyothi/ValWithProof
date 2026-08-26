"""Pull the serving index from Supabase Storage into a writable directory.

Two callers, two very different situations:

  Render / any long-lived host
      Runs at BUILD time, into data/cache/, once per deploy. Nothing is
      time-critical.

  Vercel / any serverless host
      Runs at COLD START, into /tmp, because the function filesystem is
      read-only everywhere else and the index (~190 MB) is far too big for the
      250 MB bundle. /tmp is 512 MB and survives for the life of the instance,
      so this happens once per instance, not once per request.

This is the Python counterpart of scripts/fetch_index.sh, which needs bash and
curl. It is used on Vercel because the fetch has to happen from inside the
running function rather than from a build script.

Checksums are verified for the same reason the shell version verifies them: a
truncated download produces a service that boots happily and returns garbage
similarity scores, which is far worse than a start-up that fails loudly.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import time
from pathlib import Path

BUCKET = "index"

# Only these are needed to serve. The legacy sklearn/scipy artifacts
# (backend.pkl, lexical.npz, record_ids.pkl) are deliberately NOT fetched -
# nothing on the serving path can read them any more, and they are 105 MB.
SERVING_FILES = [
    "data/cache/serving_meta.json",
    "data/cache/vocab.txt.gz",
    "data/cache/idf.npy",
    "data/cache/svd_components.npy",
    "data/cache/lexical_data.npy",
    "data/cache/lexical_indices.npy",
    "data/cache/lexical_indptr.npy",
    "data/cache/vectors.npy",
    "data/knowledge_base.serve.csv.gz",
]


def _log(msg: str) -> None:
    print(f"[fetch_index] {msg}", flush=True)


def fetch(dest_root: Path, files: list[str] | None = None,
          verify: bool = True) -> Path:
    """Download the serving index under `dest_root`. Returns dest_root.

    Idempotent: a file already present with the right size and checksum is
    left alone, so a warm instance re-entering this function does no work.
    """
    import httpx

    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set to fetch "
            "the index.")

    api = f"{url}/storage/v1/object/{BUCKET}"
    headers = {"Authorization": f"Bearer {key}"}
    dest_root = Path(dest_root)
    files = files or SERVING_FILES

    started = time.time()
    with httpx.Client(headers=headers, timeout=120.0, follow_redirects=True) as cl:
        manifest = _get_manifest(cl, api)
        wanted = {f["path"]: f for f in manifest["files"]}

        missing = [p for p in files if p not in wanted]
        if missing:
            raise RuntimeError(
                "The storage bucket has no slim serving index - missing "
                f"{missing}. Re-upload after running "
                "scripts/export_serving_index.py:\n"
                "    python scripts/upload_index.py --force")

        total = 0
        for path in files:
            entry = wanted[path]
            out = dest_root / path
            out.parent.mkdir(parents=True, exist_ok=True)

            if verify and _already_good(out, entry):
                _log(f"cached  {path}")
                continue

            _download(cl, api, entry, out)
            if verify:
                got = _sha256(out)
                if got != entry["sha256"]:
                    out.unlink(missing_ok=True)
                    raise RuntimeError(
                        f"CHECKSUM MISMATCH for {path}\n"
                        f"  expected {entry['sha256']}\n  got      {got}")
            total += out.stat().st_size
            _log(f"ok      {path}  {out.stat().st_size / 1e6:.1f} MB")

    _log(f"index ready in {time.time() - started:.1f}s "
         f"({total / 1e6:.1f} MB downloaded)")
    return dest_root


def _get_manifest(cl, api: str) -> dict:
    r = cl.get(f"{api}/manifest.json")
    r.raise_for_status()
    return json.loads(r.text)


def _already_good(out: Path, entry: dict) -> bool:
    # Size first: it is free, and it rejects the common case (absent or
    # truncated) without reading 89 MB to compute a hash.
    if not out.exists() or out.stat().st_size != entry["bytes"]:
        return False
    return _sha256(out) == entry["sha256"]


def _download(cl, api: str, entry: dict, out: Path) -> None:
    """Stream one file, reassembling it if upload_index.py split it.

    Supabase Free caps a single upload at 50 MB, so anything larger was stored
    as .part000, .part001, ... - see scripts/upload_index.py.
    """
    parts = int(entry.get("parts", 1))
    tmp = out.with_suffix(out.suffix + ".partial")
    with open(tmp, "wb") as fh:
        for i in range(parts):
            name = entry["path"] if parts == 1 else f"{entry['path']}.part{i:03d}"
            for attempt in range(3):
                try:
                    with cl.stream("GET", f"{api}/{name}") as r:
                        r.raise_for_status()
                        for chunk in r.iter_bytes(1 << 20):
                            fh.write(chunk)
                    break
                except Exception as exc:              # noqa: BLE001
                    if attempt == 2:
                        raise
                    _log(f"retry {name} after {type(exc).__name__}")
                    time.sleep(2 * (attempt + 1))
    shutil.move(str(tmp), str(out))


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Fetch the serving index.")
    ap.add_argument("--dest", default=".",
                    help="root to write under (default: the project directory)")
    ap.add_argument("--no-verify", action="store_true",
                    help="skip checksums (not recommended)")
    args = ap.parse_args()
    try:
        fetch(Path(args.dest), verify=not args.no_verify)
    except Exception as exc:                          # noqa: BLE001
        _log(f"FAILED: {exc}")
        sys.exit(1)
