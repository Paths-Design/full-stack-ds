# How to test whether a holder matters

The [analytical doctrine](../../../docs/architecture/analytical-relation-doctrine.md#what-counts-as-complete) asks what distinction would disappear if a coordinate were removed. A property such as `along` carries both presence and content. Deleting the property destroys both. Two different sums can therefore collapse even when both specify a dimension.

For a single `delete-holder` operation, compare both canonical inputs with their erased images. The images must coincide and exactly one input must survive unchanged. Count occupied slots as well. A locator can visit several assertions and can also visit undeclared properties. Exactly one occupied slot must be deleted across the pair. Check both orders. Distinct independently justified judgments, isolation and support remain separate requirements. A joint erasure needs its own minimality and isolation analysis.

| Compare | What should happen | Why |
| --- | --- | --- |
| Product sum and unrestricted sum | Admit | The first preserves date. Removing the restriction permits combining balances across dates, which the stock measure forbids. |
| Date sum and product sum | DIFFERENCE_MISATTRIBUTED | Both carry a dimension list. Deletion hides which dimension was chosen. |
| Date sum and unrestricted sum | SAME_OUTCOME | Both violate the stock restriction. |
| Unique or duplicate orders and absent rows | Admit | Observations can establish or disprove uniqueness. A declaration alone leaves it unproven. |
| Unique and duplicate orders | DIFFERENCE_MISATTRIBUTED | Both supply observations. |
| Unique orders and an empty rows map | NO_COLLISION | Deleting the orders entry leaves a map. Removing the whole property leaves none. |

For two stock requests, keep the minimum unrestricted on both sides and delete only the sum’s product restriction. This isolates one holder. Dropping both restrictions at once still changes just one input but deletes two holders. Retaining a second product restriction on both sides also fails because the global erasure changes both. Use the single occupied along test in [the witness suite](../../../packages/ds-codegen/src/analytical/necessity.test.ts) to distinguish these cases. An occurrence-specific erasure would require a separately defined operation.

## Reproduce from the repository root

```sh
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/presence-admission/replay.mjs
pnpm run analytical:footprints:check
pnpm run analytical:freeze:check
pnpm run analytical:closures:check
pnpm run analytical:final-quotient
```

Keep [the predictions](expected.json) independent of the engine. Trace stock judgments to CASE_INVENTORY_SUMMED_OVER_TIME in [the corpus](../../../packages/ds-contracts/analytical-pack/corpus.jsonl) and grain obligations to [the bindings](../../../packages/ds-contracts/analytical-fixtures/bindings.json). Freeze any new contrast before adapting the implementation. The replay compares observations, judgments, changed sides, collisions, diagnostics and [filed stimuli](../../../packages/ds-contracts/analytical-fixtures/witnesses.json). Use `--probe` only to diagnose admission before filing. It skips the filing comparison.

Inspect the raw fixtures and subjects even on success. The replay uses production erasure and judgment code. A shared mistake can survive comparison on an untested input. For a new holder, author a separate absent neighbour, a two-occupied control and an unrelated retained property. Verify the property survives erasure. Check the full filing set and the authority transition before accepting a new verdict. A consistent freeze or a local witness cannot settle the remaining coordinates or prove the combined quotient.

When witness authority changes, inspect the filed population first. Restamp compatible closures before recording footprints because the report binds the closure file. Supply the freeze recorder with explicit predecessor and successor identities and the reason for each movement. Compare verdict membership and erasure images with the predecessor, then check the legacy comparison against its pinned population. A regenerated digest alone says nothing about whether the movement is justified.
