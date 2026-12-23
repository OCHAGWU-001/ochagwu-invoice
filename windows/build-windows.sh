#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT=".."
mkdir -p resources/icons
cp "$ROOT/index.html" resources/index.html
cp "$ROOT/invoice-core.js" resources/invoice-core.js
cp "$ROOT/seasonal.js" resources/seasonal.js
if [ ! -d node_modules ]; then npm install --no-audit --no-fund; fi
./node_modules/.bin/neu build --release --embed-resources
ls -lh dist/
