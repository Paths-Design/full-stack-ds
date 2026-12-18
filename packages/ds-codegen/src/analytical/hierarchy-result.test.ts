import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { HIERARCHY_BASIS, INVENTORY_BASIS } from "./authority.js";
import { deriveHierarchy, hierarchyTable, hierarchyTraversal } from "./hierarchy-result.js";

function input(rows: Record<string, unknown>[]) {
  const key = { transformation: "nominal", key: true };
  const value = { transformation: "ratio", unit: { units: ["items"] }, additivity: { kind: "additive" } };
  const source = { grain: ["bin", "store"], fields: { store: key, bin: key, value } };
  return {
    structure: { relations: {
      stock: source,
      levels: { ...source, derivedBy: { kind: "nest", from: "stock", levels: ["store", "bin"] } },
      result: { grain: ["store"], fields: { store: key, value },
        derivedBy: { kind: "aggregate-to-grain", from: "levels", toGrain: ["store"] } },
    } },
    assertion: { kind: "aggregate", relation: "levels", field: "value", op: "sum", along: ["bin"] },
    result: "result", evidence: { rows: { stock: rows } },
  };
}

it("attributes the hierarchy separately from the flat snapshot comparison", () => {
  expect(HIERARCHY_BASIS.owns).toContain("hierarchy-result.ts");
  expect(INVENTORY_BASIS.owns).not.toContain("hierarchy-result.ts");
  expect(HIERARCHY_BASIS.owns).not.toContain("inventory.ts");
});

it("replays the frozen inventory, rebound source, renamed equal totals and invalid neighbours", () => {
  const report = JSON.parse(execFileSync(process.execPath, [
    "--import", "./packages/ds-tokens/node_modules/tsx/dist/loader.mjs",
    "scripts/analytical-inventory/hierarchy/replay.mjs",
  ], { cwd: resolve(import.meta.dirname, "../../../.."), encoding: "utf8" }));
  expect(report.failures).toEqual([]);
  expect(report.cases.wrongPrefix.reason).toBe("REL_GRAIN_SUBTOTAL_MISMATCH");
  expect(report.cases.rebound.result.source).toBe("other");
  expect(report.cases.holdout.walk.stops[2]).toEqual([[2, "a/b"], 4]);
});

it("prevents a copied subtotal or changed input from rewriting either peer", () => {
  const row = { store: "a/b", bin: 1, value: 3 };
  const result = deriveHierarchy(input([row]));
  if (result.kind !== "selected") throw Error(result.reason);
  row.value = 9;
  expect(hierarchyTable(result).rows).toEqual([["a/b", 1, 3, 3]]);
  expect(hierarchyTraversal(result).stops).toEqual([[["a/b"], 3], [["a/b", 1], 3]]);
  expect(Object.isFrozen(result.groups[0].leaves[0])).toBe(true);
  for (const peer of [hierarchyTraversal, hierarchyTable])
    expect(() => peer({ ...result, groups: [] })).toThrow(/issued/);
});

it("only reads declared populations even for names inherited from Object", () => {
  const req = input([]);
  const { stock, levels, result } = req.structure.relations;
  levels.derivedBy.from = "constructor";
  const structure = { relations: { constructor: stock, levels, result } };
  const run = (rows: object) => deriveHierarchy({ ...req, structure, evidence: { rows } });
  expect(run({}).kind).toBe("unproven");
  expect(run({ constructor: [] }).kind).toBe("empty");
  expect(run({ constructor: [{ store: "a", bin: 1, value: 2 }] }).kind).toBe("selected");
  expect(deriveHierarchy({ ...req, structure: { relations: { levels, result } }, evidence: { rows: {} } }).kind).toBe("refused");
});

it("keeps unknown counts distinct from contradiction and overflow", () => {
  const row = { store: "s", bin: 0, value: 1 };
  expect(deriveHierarchy(input([{ ...row, value: { null: "suppressed" } }])).kind).toBe("unproven");
  expect(deriveHierarchy(input([{ ...row, value: { null: "absent", value: 0 } }])).kind).toBe("refused");
  expect(deriveHierarchy(input([row, { ...row, bin: 1, value: Number.MAX_SAFE_INTEGER }])).kind).toBe("unsupported");
  const mismatched = input([row]);
  mismatched.assertion.relation = "stock";
  expect(deriveHierarchy(mismatched).kind).toBe("refused");
});
