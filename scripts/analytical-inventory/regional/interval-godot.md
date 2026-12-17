# Interval transfer to Godot

Use the [regional experiment](README.md) from the repository root. Run the projection and browser commands on a clean checkout, then pass their paired reports to the Godot observer. Choose fresh output directories.

```sh
mkdir -p tmp/interval
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/regional/interval-replay.mjs > tmp/interval/projection.json
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/regional/interval-browser.mjs tmp/interval
node scripts/analytical-inventory/regional/interval-godot.mjs tmp/interval/projection.json tmp/interval/godot /Applications/Godot.app/Contents/MacOS/Godot
```

The observer verifies the frozen inputs and origin agreement, then extracts selected outputs for the Godot consumer. The supplied reports are trusted local test evidence. A digest identifies the bytes used in this run. It does not certify how they were produced. Compare the receipt revision and producer revision for integrated runs.

Read `inputs.json` for the exact selected carriers, `observations.json` for the control tree after each replacement, `engine.log` for the process diagnostics and `receipt.json` for identities and discrepancies. Each rectangle records left, width, height, bottom offset and interval label. The comparator checks frozen shapes and typed text independently of Chromium, then compares the two peers. The control label for a floating-point quantity admits absolute error below one millionth. The exact table string and rectangle dimensions are checked separately.

Godot uses the engine focus chain and explicit focus acquisition. Vertical gaps between table rows may change. A displaced baseline, exchanged member cells or a hidden table must be detected even when other observations survive intact. Headless controls establish layout, focus traversal and carried text. Pixel visibility, physical keyboard input, screen reader speech, delivery to a shipping application and arbitrary untrusted inputs require separate evidence.
