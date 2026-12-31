#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root/web"
if [ ! -d node_modules ]; then
  npm ci
fi
npm test
npm run build
cd "$root"
./gradlew --no-configuration-cache :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
