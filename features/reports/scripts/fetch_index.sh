#!/usr/bin/env bash
# ============================================================================
# Fetch the prebuilt index from Supabase Storage. Runs on Render at build time.
#
# Counterpart to scripts/upload_index.py — that script splits anything over
# 40 MB (Supabase Free caps a single upload at 50 MB) and records the parts in
# manifest.json. This script reassembles them and checks each file against the
# SHA-256 of the original.
#
# The checksum is the point. A truncated download would otherwise produce a
# service that boots happily and then returns garbage similarity scores, which
# is a much worse failure than a build that stops here.
#
# Run from the valwithproof/ directory. Needs SUPABASE_URL and
# SUPABASE_SERVICE_ROLE_KEY in the environment.
# ============================================================================
set -euo pipefail

BUCKET="index"
API="${SUPABASE_URL%/}/storage/v1/object/${BUCKET}"
AUTH="Authorization: Bearer ${SUPABASE_SERVICE_ROLE_KEY}"

if [[ -z "${SUPABASE_URL:-}" || -z "${SUPABASE_SERVICE_ROLE_KEY:-}" ]]; then
  echo "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set." >&2
  exit 1
fi

echo "Fetching index from ${SUPABASE_URL}"

mkdir -p data/cache

# --retry covers Supabase's occasional 5xx under load; without it a single
# blip fails the whole deploy.
curl_get() {
  curl -sSfL --retry 3 --retry-delay 2 --retry-connrefused -H "$AUTH" "$1" -o "$2"
}

curl_get "${API}/manifest.json" manifest.json

# Only python3 is guaranteed present in Render's python runtime — jq is not.
mapfile -t ENTRIES < <(python3 - <<'PY'
import json
for f in json.load(open("manifest.json"))["files"]:
    print(f"{f['path']}\t{f['parts']}\t{f['sha256']}\t{f['bytes']}")
PY
)

for line in "${ENTRIES[@]}"; do
  IFS=$'\t' read -r path parts sha bytes <<<"$line"
  mkdir -p "$(dirname "$path")"

  if [[ "$parts" -eq 1 ]]; then
    curl_get "${API}/${path}" "$path"
  else
    : > "$path"
    for ((i = 0; i < parts; i++)); do
      part=$(printf "%s.part%03d" "$path" "$i")
      curl_get "${API}/${part}" "${path}.tmp"
      cat "${path}.tmp" >> "$path"
      rm -f "${path}.tmp"
    done
  fi

  got_sha=$(sha256sum "$path" | cut -d' ' -f1)
  got_bytes=$(stat -c%s "$path")

  if [[ "$got_sha" != "$sha" ]]; then
    echo "CHECKSUM MISMATCH: $path" >&2
    echo "  expected $sha ($bytes bytes)" >&2
    echo "  got      $got_sha ($got_bytes bytes)" >&2
    echo "  Re-run: python scripts/upload_index.py --force" >&2
    exit 1
  fi

  printf '  ok %-38s %s bytes (%s part(s))\n' "$path" "$got_bytes" "$parts"
done

rm -f manifest.json
echo "Index ready."
