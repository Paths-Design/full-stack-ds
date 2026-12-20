# Directed graph occurrence checks

A [graph view](../../../packages/ds-codegen/src/analytical/graph-view-model.ts)
binds the node population independently of the edge population. A node with
no incident edges must still appear in both projections. The
[interpreter](../../../packages/ds-codegen/src/analytical/graph-projection.ts)
checks the named declarations even for an empty population. A missing
population leaves the result unproven. A supplied empty edge population
makes every declared node an isolate. A name such as `constructor` only
supplies evidence when the source actually owns that entry.

## Reproduce the distinctions

Run from the repository root with the workspace dependencies installed.

```sh
pnpm exec vitest run packages/ds-codegen/src/analytical/graph-projection.test.ts
node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/graph-occurrences/replay.mjs
```

Compare the decoded ordered endpoint pairs with [the predicted rewiring](expected.json)
and [repeated occurrences](multiplicity.json). The observer computes reachability
from the recovered edges. Equal flow totals can describe different reachable
sets. An occurrence ordinal identifies a position in this result. It cannot
recover a source transfer identifier after a reorder.

The [partner tests](../../../packages/ds-codegen/src/analytical/graph-projection.test.ts)
remove one isolated node from a graph with multiple isolates, a loop and repeated
edges. Check the remaining isolates directly and decode each serialized peer.
Both decoders can agree while a stale isolate list in the supplied result
disagrees with both of them. For a separate sensitivity check, rename one
isolated node to a fresh value. Reusing an occupied identity tests duplicate
rejection and cannot establish sensitivity to a valid identity change.

The experiment observes typed graph data. Layout, interactive traversal,
weights and non-DOM presentation require separate consumer evidence under
the [analytical capability contract](../../../docs/architecture/analytical-capability-contract.md).
