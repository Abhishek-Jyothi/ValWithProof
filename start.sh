#!/usr/bin/env bash
# ValWithProof — start the whole product.
set -euo pipefail
cd "$(dirname "$0")"

command -v node >/dev/null || {
  echo "  Node.js is not on PATH. Install Node 20 or newer from https://nodejs.org"
  exit 1
}

if [ ! -d features/apis/node_modules ]; then
  echo
  echo "  First run — installing dependencies for the four features."
  echo "  This happens once and takes a few minutes."
  echo
  node scripts/setup.js || true
fi

echo
echo "  Starting ValWithProof on http://localhost:8080"
echo "  Press Ctrl+C to stop everything."
echo
exec node gateway/server.js
