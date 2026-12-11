import { describe, it, expect } from "vitest";
import { inventoryCases, tuesday } from "../../../scripts/analytical-inventory/cases.js";
import { compareSnapshot } from "../../../packages/ds-codegen/src/analytical/inventory.js";

describe("task-driven snapshot", () => {
  it("sums lots within a snapshot, retains distinct keys and withdraws stale results", () => {
    const cases = inventoryCases();
    expect(cases.map(c => [c.name, c.status, c.rows.map(r => [r.key, r.value])])).toEqual([
      ["Monday", "selected", [["Seattle", 100], ["Portland", 80], ["Boston", 60]]],
      ["Tuesday", "selected", [["Seattle", 120], ["Portland", 90], ["Boston", 70]]],
      ["Ascending", "selected", [["Boston", 70], ["Portland", 90], ["Seattle", 120]]],
      ["West", "selected", [["Seattle", 120], ["Portland", 90]]],
      ["Readback", "selected", [["Seattle", 120], ["Portland", 90], ["Boston", 70]]],
      ["Invalid", "refused", []], ["Missing", "unproven", []], ["Empty", "empty", []],
      ["Typed", "selected", [[1, 2], ["1", 3]]], ["Unsupported", "unsupported", []],
    ]);
    expect(cases[1].choices.sort()).toEqual(["metric", "readback"]);
    expect(cases[4].choices).toEqual(["readback"]);
    expect(cases[4].rows.map(r => r.extent)).toEqual([0, 0, 0]);
    expect(cases[1].rows.map(r => r.extent)).toEqual([240, 180, 140]);
  });
  it("does not invent an additive axis, parent, quantity or task", () => {
    const input = structuredClone(tuesday);
    input.structure.relations.stock.fields!.quantity.additivity = { kind: "semi-additive", nonAdditiveAlong: ["lot"] };
    expect(compareSnapshot(input)).toMatchObject({ status: "refused", rows: [] });
    input.structure.relations.stock.fields!.quantity.additivity = { kind: "non-additive" };
    expect(compareSnapshot(input)).toMatchObject({
      status: "refused",
      reason: expect.stringContaining("REL_ADDITIVITY_SUM_SEMIADDITIVE"),
      rows: [],
    });
    const [a,b] = tuesday.population!;
    for (const [patch, status] of [
      [{ region: "East" }, "refused"], [{ quantity: NaN }, "unproven"], [{ quantity: -5 }, "refused"],
      [{ quantity: Number.MAX_SAFE_INTEGER }, "unsupported"],
    ] as const) expect(compareSnapshot({ ...tuesday, population: [a, { ...b, ...patch }] })).toMatchObject({ status, rows: [] });
    expect(compareSnapshot({ ...tuesday, task: "distribution" })).toMatchObject({ status: "unsupported", rows: [] });
    expect(compareSnapshot({ ...tuesday, filter: "North" })).toMatchObject({ status: "empty", rows: [] });
  });
  it("propagates contradicted and missing bounds instead of rendering a plausible count", () => {
    const request = structuredClone(tuesday);
    const fields = request.structure.relations.stock.fields!;
    fields.quantity.bounds = { lower: "lo", upper: "hi" };
    expect(compareSnapshot(request)).toMatchObject({ status: "refused", reason: "Unknown endpoint" });
    fields.lo = fields.hi = { transformation: "ratio" };
    expect(compareSnapshot(request)).toMatchObject({ status: "unproven", rows: [] });
    request.population = request.population!.map(row => ({ ...row, lo: 0, hi: 75 }));
    expect(compareSnapshot(request)).toMatchObject({ status: "refused", reason: "Contradicted bounds", rows: [] });
    request.population = request.population.map(row => ({ ...row, hi: 100 }));
    expect(compareSnapshot(request).rows.map(row => row.value)).toEqual([120, 90, 70]);
  });
  it("displays a semi-additive stock snapshot at its declared warehouse grain", () => {
    const request = structuredClone(tuesday);
    const relation = request.structure.relations.stock;
    relation.grain = ["warehouse"];
    relation.fields.quantity.additivity = { kind: "semi-additive", nonAdditiveAlong: ["warehouse"] };
    request.population = request.population!.filter(row => row.lot === "a");
    const observed = compareSnapshot(request);
    expect(observed.status).toBe("selected");
    expect(observed.rows.map(row => [row.key, row.value])).toEqual([["Portland", 90], ["Seattle", 80], ["Boston", 70]]);
    request.population.push({ ...request.population[0], quantity: 1 });
    expect(compareSnapshot(request)).toMatchObject({ status: "refused", reason: "Duplicate observation", rows: [] });
  });
  it("does not depend on names, input order or unrelated fields", () => {
    const renamed = structuredClone(tuesday);
    renamed.name = "Other";
    renamed.relation = "supply";
    renamed.structure.relations = { supply: renamed.structure.relations.stock };
    renamed.population!.reverse();
    expect(compareSnapshot(renamed)).toEqual({ ...compareSnapshot(tuesday), name: "Other" });
  });
});
