// Run from the repository root with the workspace tsx loader.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { GraphViewFile } from "../../../packages/ds-codegen/src/analytical/graph-view-model.ts";
import { denoteGraph, produceGraph, recoverGraph } from "../../../packages/ds-codegen/src/analytical/graph-projection.ts";

function frozen(file, digest) {
  const bytes = readFileSync(new URL(file, import.meta.url));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest);
  return JSON.parse(bytes);
}
const spec = frozen("expected.json", "9d8b08d2fce25b386d0937c4b39b73a097b9d1856fd701cf0d7819e5320a6237");
const repeats = frozen("multiplicity.json", "cc95f3ecba17f5e6c382d64b31c675c6ed969b19fd1145e4da1218aedb12d373");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const report = { revision: git("rev-parse", "HEAD"), changes: git("status", "--porcelain"), cases: [], failures: [] };
const rows = spec.rows.map(row => Object.fromEntries(spec.fields.map((key, i) => [key, row[i]])));
const nominal = { transformation: "nominal" }, key = { ...nominal, key: true };
const structure = { relations: {
  locations: { grain: ["id"], fields: { id: key } },
  transfers: { grain: ["transfer"], fields: {
    transfer: key, src: nominal, dst: nominal, via_source: nominal, via_target: nominal, amount: { transformation: "ratio" },
  } },
} };

// Distances are read from the wire peer alone. No production path search is assumed.
function distances(edges) {
  const reached = new Map([["a", 0]]);
  for (const [node, distance] of reached) {
    for (const { from, to } of edges) if (node === from && !reached.has(to)) reached.set(to, distance + 1);
  }
  return { reachable: [...reached.keys()].sort().join(""), toD: reached.get("d") ?? null };
}

function replay(name, transfers, fromField, toField, expected) {
  const binds = { nodes: { relation: "locations", keyField: "id" }, edges: { relation: "transfers", fromField, toField } };
  const input = GraphViewFile.parse({
    structure, rows: { locations: spec.universe.map(id => ({ id })), transfers }, views: [{ id: "GV_REWIRE", binds }],
  });
  const result = denoteGraph(input.views[0].binds, input);
  assert.equal(result.kind, "denoted");
  const graph = { nodes: spec.universe, edges: transfers.map(row => ({ from: row[fromField], to: row[toField] })), isolates: ["i"] };
  assert.deepEqual(result.graph, graph);
  const outputs = JSON.parse(JSON.stringify(produceGraph(result.graph)));
  for (const [kind, output] of Object.entries(outputs)) {
    const decoded = recoverGraph(output);
    const paths = distances(decoded.edges);
    report.cases.push({ name, kind, graph, output, decoded, paths });
    try {
      assert.deepEqual(decoded, graph);
      if (expected) assert.deepEqual(paths, expected);
    } catch (error) {
      report.failures.push({ name, kind, detail: error.message });
    }
  }
}
for (const [s, t, letters, reachable, toD] of spec.cases) {
  const successors = [...rows].sort((a, b) => a[s].localeCompare(b[s])).map(row => row[t]).join("");
  assert.equal(successors, letters);
  for (const [x, y] of [[s, t], [t, s]]) {
    replay(x + "/" + y, rows, x, y, { reachable, toD });
    replay(x + "/" + y + "/reordered", [...rows].reverse(), x, y, { reachable, toD });
  }
}
for (const [name, extra, size] of repeats.cases) {
  const population = rows.concat(extra.map(([transfer, src, dst]) => ({ transfer, src, dst, via_source: src, via_target: dst, amount: 4 })));
  assert.equal(population.length, size);
  replay(name, population, "src", "dst");
}
console.log(JSON.stringify(report, null, 2));
if (report.failures.length) process.exitCode = 1;
