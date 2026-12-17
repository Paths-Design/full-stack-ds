---
doc_id: ARCH-ANALYTICAL-INTERVAL-PROJECTION-01
authority: architecture
status: active
title: Bounded interval projection
owner: "@darianrosebrook"
updated: 2026-12-17
governs:
  - packages/ds-codegen/src/analytical/interval-projection.ts
  - scripts/analytical-inventory/regional/interval-replay.mjs
  - scripts/analytical-inventory/regional/interval-render.ts
---

# Bounded interval projection

This experiment exercises the [analytical capability contract](analytical-capability-contract.md) on a complete snapshot of disjoint contributions. The author supplies the entity universe, the expected contribution roster, the part-to-unit mapping, the observations, the snapshot predicate and the interval policy. A contribution missing from both the source and the roster cannot be detected from those inputs.

## Meaning and candidate selection

The interval view binds the snapshot before aggregation. Its result has endpoint grain, including an explicit record for an empty interval. A source-grain declaration of bin closure alone cannot supply this population. The task table in `projection.ts` admits distribution on interval results. Ordinary relation and graph requests remain unsupported. Missing evidence and refusal do not enter candidate enumeration.

The independent universe in `scripts/analytical-inventory/regional/interval-programs.json` limits the claim to rectangular extents and complete textual rows. A linear position carries both endpoints. A zero-based length carries density. A count may drive that length only when all widths are equal. In that case area differs from count by the common width as well as both scale factors. A complete tabular row carries the interval, count, density and typed members. It has no baseline. A target with an area channel alone cannot supply either a horizontal interval mapping or a vertical length.

The evaluator checks every choice against target capacities and the required claims. Empty admissible membership is possible even when the task is supported. Lowering rechecks the selected identity in the current result and inventory. Missing realization support leaves an explicit reason. A separately selected table can remain when metric geometry cannot be represented.

## Execution

Run from the repository root under Node 22 with installed workspace dependencies.

```sh
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/regional/interval-replay.mjs
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/regional/interval-browser.mjs tmp/projection/browser
```

The replay prints source identity, decisions, selected outputs and control observations. The browser command starts a loopback consumer and writes screenshots and `observations.json` to the specified directory. Use a fresh directory per observation. Derive and project in one checkout. A qualified result is recursively frozen and registered in the issuing module. Copies and externally supplied results cannot authorize a selection. Re-derive from source inputs across a process boundary. The registration does not authenticate a serialized browser payload.

The frozen [peer experiment](../../scripts/analytical-inventory/regional/interval-peers.json) distinguishes two losses. Switching snapshots can change exact stock without changing either output. Exchanging warehouse values can preserve every rectangle while changing typed membership in the table. The browser compares visible headings, caption, accessible table structure and reachable rows. Cell padding must change row height without changing those observations. A shifted baseline can preserve painted column totals. A transparent mark can retain a layout box. Compare geometry and painted columns separately, using the saturated marks and neutral background of this experiment.

The browser receives lowered outputs. The observer independently checks the visible labels, mark associations, common baseline, dimensions, area and interval rows. A mutation of equal-count membership may leave the area unchanged. A baseline shift may preserve every height. The observer must detect each fault in the affected output while retaining the unaffected peer. The observations cover a standalone Chromium consumer at the recorded viewport. They leave speech, other engines, the application upload path, broader compositional search and the [doctrine's](analytical-relation-doctrine.md) subtraction obligations open.
