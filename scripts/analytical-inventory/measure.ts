import { INVENTORY_BASIS, compositeOutputDigest, digestOf } from "../../packages/ds-codegen/src/analytical/authority.js";
import { bindOperation, enumerate, EXPERIMENT_TARGET, judgeComposite } from "../../packages/ds-codegen/src/analytical/projection.js";
import { expandedCompositeInputs } from "../analytical-composite-preview.js";
import { inventoryCases, tuesday } from "./cases.js";
import { writeFileSync } from "node:fs";

if (!process.argv[2]) throw new Error("Supply an output JSON path");
console.log(JSON.stringify({ inventoryBasis: digestOf(INVENTORY_BASIS), compositeOutputBasis: compositeOutputDigest() }));
writeFileSync(process.argv[2], JSON.stringify(inventoryCases(), null, 2));
function measure(label: string, run: () => unknown) {
  const observations = [];
  for (let i = 0; i < 15; i++) {
    const start = performance.now();
    const result = run();
    observations.push({ ms: performance.now() - start, rss: process.memoryUsage().rss, result });
  }
  console.log(JSON.stringify({ label, observations }));
}
for (const fields of [0, 100, 1000]) {
  const structure = structuredClone(tuesday.structure);
  for (let i = 0; i < fields; i++) structure.relations.stock.fields!["extra" + i] = { transformation: "nominal" };
  const admitted = bindOperation(structure, { relation: "stock", field: "quantity", op: "sum", along: ["lot"] });
  for (const count of [3, 6, 12]) measure("extra fields=" + fields + " channels=" + count, () => {
    const inventory = { ...EXPERIMENT_TARGET, channels: EXPERIMENT_TARGET.channels.slice(0, count) };
    const e = enumerate({ structure, admitted, task: tuesday.task, inventory });
    return { ...e.population, retained: e.retained.length };
  });
}
const input = expandedCompositeInputs().find(c => c.name === "Nested sharing")!.input;
const outer = input.composite;
if (outer.combinator !== "facet") throw new Error("Expected facet");
for (let depth = 1; depth <= 8; depth++) {
  if ([1, 4, 8].includes(depth)) measure("facet depth=" + depth, () => judgeComposite(input).verdict.kind);
  input.composite = { ...outer, parts: [{ kind: "composite", composite: input.composite }] };
}
