#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
digest=$(node ../check.mjs)
mkdir -p .build/documents
# Changing the linker argument forces SwiftPM to relink on JSON-only edits.
source="$PWD/.build/documents/$digest.bin"
node ../check.mjs --binary > "$source"
engine="$PWD/$(node engine.mjs)"
swift build -c release -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __trail_js -Xlinker "$engine" \
     -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __app_json -Xlinker "$source"
bundle=../dist/Trailbook.app/Contents
mkdir -p "$bundle/MacOS"
cp .build/release/Trailbook "$bundle/MacOS/"
cat > "$bundle/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>design.paths.Trailbook</string>
<key>CFBundleExecutable</key><string>Trailbook</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleName</key><string>Trailbook</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
</dict></plist>
PLIST
codesign --force --sign - ../dist/Trailbook.app
"$bundle/MacOS/Trailbook" --smoke "$digest"
