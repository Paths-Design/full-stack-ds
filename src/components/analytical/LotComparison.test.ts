import { expect, it } from "vitest";
import { compareLots } from "../../../scripts/analytical-inventory/regional/comparison";
import { readLots } from "./LotComparison";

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
