---
doc_id: ARCH-ANALYTICAL-HIERARCHY-01
authority: architecture
status: active
title: Bound inventory hierarchy results
owner: "@darianrosebrook"
updated: 2026-12-17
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
These peers describe rows and stops in memory. Interactive navigation,
speech and transfer across serialization require separate observations under
the [capability contract](analytical-capability-contract.md).

Run `node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/hierarchy/replay.mjs`
from the repository root. Compare the full paths, including zero quantities,
against [the independently authored predictions](../../scripts/analytical-inventory/hierarchy/expected.json).
The renamed example has equal subtotals and identical quantities. Only typed
membership distinguishes the assignments.
