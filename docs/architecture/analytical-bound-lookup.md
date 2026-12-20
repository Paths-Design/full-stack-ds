---
doc_id: ARCH-ANALYTICAL-BOUND-LOOKUP-01
authority: architecture
status: active
title: Typed snapshot lookup
owner: "@darianrosebrook"
updated: 2026-12-18
governs:
  - packages/ds-codegen/src/analytical/bound-lookup.ts
---

# Typed snapshot lookup

[The lookup evaluator](../../packages/ds-codegen/src/analytical/bound-lookup.ts)
accepts base relation declarations and scalar rows. An optional equality
slice fixes one nominal grain dimension. Each binding reads a nominal field
on the left and matches it by typed equality to the sole grain field of a
right population. Each selected left path has exactly one match per binding.
The path uses the surviving grain columns in declaration order. Numbers and
strings remain distinct. One-to-one also requires unique matched endpoints.
These checks describe the supplied snapshot. They cannot prove uniqueness
or coverage in an external population.

Computed mode indexes supplied right rows. Supplied mode additionally checks
explicit pairs against the binding, including pairs whose quantities agree.
An incomplete claim cannot establish coverage. An explicit complete list
missing a known path contradicts that claim. Absent evidence is unproven.
Only a selected result exposes rows and matches.

The [regional replay](../../scripts/analytical-inventory/regional/replay.mjs)
declares stock semi-additive along day. The same declaration supplies the
cross-day refusal and both snapshots. Equality selection fixes the day
before product aggregation. A restriction along any remaining dimension
stays on the result. The replay binds region and unit, then passes the issued rows and declaration to
the inventory comparison. A right count can repeat across left rows.
The output marks that field non-additive. The distinct count consumer
counts each matched right key once and accepts only the original issued
object. This is a bounded in-process lookup. General joins, inferred
cardinality, serialized authority and Stage 2 ratification remain outside
its [proof scope](analytical-capability-contract.md).

## Browser upload

In the analytical scratch view, open **Analyze a stock file** and upload
the `input` object from the [browser experiment](../../scripts/analytical-inventory/lookup/web-expected.json).
The file uses one of two inputs, a flat `population` or a dated `snapshot`.
The [source declaration](../../scripts/analytical-inventory/regional/source.ts)
is shared by the regional replay and the upload handler. A stock tuple holds
day, warehouse, product, quantity and an optional alternate location.
The location and product catalogs pair each ID with its region or unit.
The file accepts up to 500 rows per list within the 128 KiB request limit.

Change `snapshot.locationField` from `warehouse` to `alternate` to move
regional membership while preserving the warehouse key. The optional
`snapshot.evidence` carries a Boolean `complete` and a `links` array of
`[[warehouse, product], location]` pairs for the selected day. Omit evidence
to compute associations from the selected field. A stale pair contradicts
that field. Incomplete evidence with no contradiction is unproven.
The browser receives selected comparison rows or a standing with no rows.
The original matched paths remain in the evaluator.

## Cross-target replay

Use a fresh output directory and a dedicated browser port. Run the commands
from the same clean checkout. The [transfer observer](../../scripts/analytical-inventory/lookup/verify-transfer.mjs)
records its checkout and the report digest. Capture the browser checkout
separately because the report alone cannot establish which server supplied it.

```sh
out=$(mktemp -d)
FSDS_E2E_PORT=5337 PLAYWRIGHT_JSON_OUTPUT_FILE="$out/browser.json" pnpm exec playwright test e2e/analytical-composite.spec.ts --workers=1 --reporter=list,json
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/lookup/verify-transfer.mjs "$out/browser.json" "$out/transfer" /path/to/Godot
```

Each engine process receives one regional HTTP result together with its
standard verifier cases. A malformed upload has no analytical result to
transfer. The observer compares typed keys, label order, metric dimensions
and dispositions. It also checks numeric values on the wire. A change to a
numeric field alone can leave the label and metric unchanged. Headless
control inspection does not establish speech, pixels or continuous focus
across separate engine processes.

Run the following from the checkout root. Inspect the actual matched paths
and assignments alongside the [frozen cases](../../scripts/analytical-inventory/lookup/expected.json).

```sh
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/lookup/replay.mjs
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/regional/replay.mjs
```
