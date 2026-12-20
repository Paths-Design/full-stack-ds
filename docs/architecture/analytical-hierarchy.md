---
doc_id: ARCH-ANALYTICAL-HIERARCHY-01
authority: architecture
status: active
title: Bound inventory hierarchy results
owner: "@darianrosebrook"
updated: 2026-12-20
governs:
  - packages/ds-codegen/src/analytical/hierarchy-result.ts
---

# Bound inventory hierarchy results

[Hierarchy derivation](../../packages/ds-codegen/src/analytical/hierarchy-result.ts)
accepts a relational structure, the name of a subtotal result, a sum assertion
and optional evidence. The declaration connects the subtotal to a nested
relation and the nest to a base relation. Only the bound base supplies the
measurements. Supplying derived rows is a contradiction. A generic flat sum
cannot establish that its grouping is a prefix of an authored hierarchy.

The supported input has two nominal key levels and a single additive count
in one unit. A full path identifies a leaf. A subtotal groups by the first
level and collapses the second. The derivation checker judges membership,
the operation checker judges the sum and the evaluator computes each amount.
The population is the supplied snapshot. Coverage of a larger universe
requires independent evidence. Missing and empty populations have separate
outcomes. Neither produces peers.

An issued immutable result supplies both a table and a depth-first traversal.
The table repeats the subtotal beside each leaf. The traversal visits each
parent before its children. Numeric identifiers sort first, then strings
in UTF-16 code unit order. The receiving process checks object identity.
The [upload adapter](../../scripts/analytical-inventory/hierarchy/upload.ts)
calls both projections on the issued object before serializing them.
The [browser](../../src/components/analytical/Hierarchy.tsx) displays the
rows and uses the traversal for a separate list and keyboard controls.
The browser receives data, without the issuing process's object identity.
Text and focus share a source, so compare both with independent predictions.

Run `node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/hierarchy/replay.mjs`
from the repository root. Compare the full paths, including zero quantities,
against [the independently authored predictions](../../scripts/analytical-inventory/hierarchy/expected.json).
The renamed example has equal subtotals and identical quantities. Only typed
membership distinguishes the assignments.

## Try a binding change

Run `pnpm run dev`, open `/#/scratch/analytical-fixtures` and expand
**Analyze a stock file** in Stock inventory. Upload the following JSON.

```json
{
  "hierarchy": {
    "columns": ["zone", "depot", "qty"],
    "unit": "items",
    "from": "base",
    "base": [["north", 1, 7], ["north", "1", 5], ["south", "B", 0]],
    "other": [["north", 1, 5], ["north", "1", 7], ["south", "B", 0]]
  }
}
```

Change only `from` to `other` and resubmit. North still totals 12.
The numeric depot changes from 7 to 5 and the text depot from 5 to 7.
Tab through the controls. Each focused path should agree with its table
row and readback. The zero at south B remains reachable. Summing the
repeated subtotal column would count north twice.

The file contains one hierarchy and no other top-level fields. The three
distinct columns name parent, child and count in that order. Column names
and the unit match `^[a-z][a-z0-9_]*$`. Names, unit and string keys
are bounded to 128 UTF-16 code units. Each row supplies exactly three
values. Numeric keys and counts must be safe integers. The evaluator
refuses negative counts. The upload accepts at most 500 rows across both populations
within the inventory endpoint's 128 KiB limit. Omitting the bound array
leaves evidence unproven. Supplying an empty array yields an empty result.
The optional `op` accepts `sum` (default) or `mean`. A mean yields
`unsupported`. The optional `subtotal` names a level and defaults to
the parent. A subtotal on the child alone violates the prefix rule.
Malformed files receive HTTP 400. A well-formed request receives the
engine's disposition over HTTP 200, including a refused derivation.

Run `pnpm exec playwright test e2e/analytical-composite.spec.ts --workers=1 -g hierarchy`.
The [browser tests](../../e2e/analytical-hierarchy.ts) retain exchanges,
observed cells, readback, focus and a screenshot. Compare them with the
[frozen expectations](../../scripts/analytical-inventory/hierarchy/web-expected.json).
The tests also delay a parsed response through a replacement. They exercise
two levels in Chromium. Recursive navigation, speech and non-DOM hierarchy
transfer need separate evidence under the [capability contract](analytical-capability-contract.md).
