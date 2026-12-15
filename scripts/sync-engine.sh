#!/bin/sh
# The mapper is shared by the browser and the server. Edit it in frontend/src/engine, then copy it across.
# usage: sh scripts/sync-engine.sh /path/to/A-Frame-backend
set -e
B="${1:?backend folder}"
mkdir -p "$B/src/engine"
cp "$(dirname "$0")"/../src/engine/*.js "$B/src/engine/"
sed "s#'../src/engine/#'./#g" "$(dirname "$0")/check-engine.mjs" > "$B/src/engine/check-engine.mjs"
