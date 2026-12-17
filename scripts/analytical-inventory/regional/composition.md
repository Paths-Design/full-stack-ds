# Snapshot comparison experiment

The [capability contract](../../../docs/architecture/analytical-capability-contract.md) requires composition obligations to follow from the operands. This experiment asks which projections can repeat over a supplied order of qualified snapshots. Its [frozen basis](composition.json) covers one partition dimension and the [bounded interval universe](../../../docs/architecture/analytical-interval-projection.md).

Run from a clean checkout with Node 22 and Chromium installed. Use a fresh browser output directory.

```sh
mkdir -p tmp/composition
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/regional/composition.mjs > tmp/composition/search.json
node scripts/analytical-inventory/regional/composition-browser.mjs tmp/composition/search.json tmp/composition/browser
```

## What the comparison requires

Snapshot keys are typed and distinct. Caller order is presentation order. A nominal partition supplies no temporal ordering claim. Within the common source namespace the comparison requires the same bindings except the snapshot value, entity and parent pairs, typed contribution roster, unit, closure and endpoints. A roster is the supplied coverage witness. The checker cannot prove that both inputs did not omit the same real contribution or that identical identifiers across unrelated systems denote the same entities. It performs no conversion between differently named units or bindings.

The search intersects admitted program identities across panels. Each numerical channel contributes a shared or free policy. Exact tabular rows have no numerical scale policy. Inspect admits free policies. Frequency comparison requires shared domain and magnitude or exact frequencies. A coincident pair of free scales cannot authorize a shared-scale claim. Lowering checks the selected identity, scale factors and evidence again. The browser receives only selected outputs and checks panel alignment before pairing visible tables and geometry.

## Limits of recovery

`cases.original.lossWitness` changes one quantity without changing the two displayed snapshot keys. Both selected peers are equal even though the change in total stock differs. The loss field addresses recovery of total change from occupied intervals under the nonnegative safe-integer domain. It indicates ambiguity when a valid within-bin increase from the least possible population total exists. External constraints or raw stock records can supply additional facts. A singleton occupied domain need not lose the underlying quantity. The program universe still has no operator that presents exact total change. The unmet task is recorded independently of loss.

Inspect `cases.changedRoster` for the contribution collision, `cases.unfamiliar` for redistribution under a second set of cuts and `observations.json` for the rendered order, dimensions, labels, units, membership and hostile changes. The Chromium experiment uses the standalone interval renderer. This scope does not infer a partition from arbitrary tables, search across layer and embed trees, guarantee a general comparison beyond this bounded algebra, or demonstrate composition in the shipping application.
