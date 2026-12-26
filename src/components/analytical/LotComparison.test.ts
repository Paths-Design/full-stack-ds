import { expect, it, vi } from "vitest";
import * as discovery from "../../../packages/ds-codegen/src/analytical/composite-discovery";
import { readFileSync } from "node:fs";
import { compareLots } from "../../../scripts/analytical-inventory/regional/comparison";
import { readLots } from "../../../scripts/analytical-inventory/regional/lot-readback";

it("recovers every frozen tree from the actual upload adapter", () => {
  const fixture = (name: string) => JSON.parse(readFileSync(
    new URL("../../../scripts/analytical-inventory/regional/" + name + ".json", import.meta.url), "utf8"));
  const { stock, products, locations } = fixture("experiment");
  const { required, universe } = fixture("comparison");
  const spy = vi.spyOn(discovery, "discoverComposites");
  try {
    const result = compareLots({ stock, products, locations, days: [1, 2], locationField: "warehouse" });
    if (result.status !== "selected") throw new Error(result.reason);
    expect(spy).toHaveBeenCalledTimes(1);
    const search = spy.mock.results[0]!.value as ReturnType<typeof discovery.discoverComposites>;
    expect(search.complete).toBe(true);
    const ids = search.candidates.map(({ composite: tree }) => {
      if (tree.combinator === "layer") return "overlay";
      if (tree.combinator !== "facet") throw new Error("Unexpected host");
      const together = tree.parts.length === 1 && tree.parts[0]?.kind === "composite"
        && tree.parts[0].composite.combinator === "layer";
      if (!together) expect(tree.parts.map(p => p.kind)).toEqual(["qualified", "qualified"]);
      return [tree.partition, together ? "together" : "separate", tree.policy.position].join("/");
    });
    expect([...ids].sort()).toEqual([...universe].sort());
    const chosen = search.candidates[ids.indexOf(required)]!;
    expect(chosen.metric.kind).toBe("unsupported");
    if (chosen.readback.kind !== "selected") throw new Error("Expected dated readback");
    expect(result.artifact.carrier).toEqual(chosen.readback.program.carrier);
  } finally {
    spy.mockRestore();
  }
});

const input = {
  days: ["1", 1], locationField: "warehouse", locations: [[1, "East"]],
  products: [["a", "items"], ["b", "items"]],
  stock: [["1", 1, "a", 0], ["1", 1, "b", 7], [1, 1, "b", 0], [1, 1, "a", 3]],
};

it("joins by typed keys and binds dates to readings through the wire", () => {
  const result = compareLots(input);
  if (result.status !== "selected") throw new Error(result.reason);
  const wire = structuredClone(result.artifact);
  wire.carrier.datasets.reverse();
  expect(readLots(JSON.parse(JSON.stringify(wire)))).toMatchObject({
    first: "1", second: 1, rows: [
      { product: "a", quantity: 0, next: 3 }, { product: "b", quantity: 7, next: 0 },
    ],
  });
  const obs = wire.carrier.datasets[0]!.result.observations[0]!;
  Object.assign(obs.values, { day: "1" });
  expect(readLots(wire)).toBeUndefined();
});

it("withholds a partial search and distinguishes incompatible data from missing premises", () => {
  expect(compareLots(input, 8).status).toBe("incomplete");
  expect(compareLots({ ...input, stock: input.stock.slice(1) }).status).toBe("unproven");
  expect(compareLots({ ...input, days: [1, 1] }).status).toBe("refused");
  expect(compareLots({ ...input, products: [["a", "kg"], ["b", "items"]] }).status).toBe("refused");
  expect(compareLots({ ...input, days: [1, 2] }).status).toBe("empty");
});
