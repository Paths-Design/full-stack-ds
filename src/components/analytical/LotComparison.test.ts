import { expect, it, vi } from "vitest";
import * as discovery from "../../../packages/ds-codegen/src/analytical/composite-discovery";
import { resolve } from "node:path";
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

it("checks channel supply independently of ordered comparison membership", () => {
  const plan = JSON.parse(readFileSync(resolve(import.meta.dirname,
    "../../../scripts/analytical-inventory/regional/comparison-capabilities.json"), "utf8"));
  const spy = vi.spyOn(discovery, "discoverComposites");
  try {
    for (const [name, supply] of Object.entries({
      both: ["position", "text"], position: ["position"], text: ["text"], neither: [], cut: ["text"],
    } as const)) {
      const result = compareLots(input, name === "cut" ? 51 : 52, supply);
      const search = spy.mock.results.at(-1)!.value as ReturnType<typeof discovery.discoverComposites>;
      expect(search.candidates).toHaveLength(plan[name].proposals);
      expect(search.complete).toBe(name !== "cut");
      expect(search.candidates.some(c => c.metric.kind === "selected")).toBe(false);
      if (name === "cut") {
        expect(result.status).toBe("incomplete");
        continue;
      }
      // Independent product from the frozen universe. The two mixed assignments
      // have four possible policy pairs, ordered by position then text.
      const expected = ["position/position", "text/text", "position/text", "text/position"].flatMap(pair => {
        const policies = pair === "position/position" || pair === "text/text"
          ? ["shared", "free"] : ["shared/shared", "shared/free", "free/shared", "free/free"];
        return [pair + "/overlay", ...["warehouse", "product"].flatMap(axis =>
          ["together", "separate"].flatMap(group => policies.map(policy => [pair, axis, group, policy].join("/"))))];
      });
      const observed = search.candidates.map(({ composite: c }) => {
        if (c.combinator === "embed") throw new Error("No host supplied");
        const leaves = c.parts.flatMap(part => {
          if (part.kind === "qualified") return [part];
          if (part.kind !== "composite" || part.composite.combinator !== "layer") throw new Error("Unexpected grouping");
          return part.composite.parts;
        });
        const pair = leaves.map((leaf, i) => {
          if (leaf.kind !== "qualified") throw new Error("Unexpected operand");
          expect(leaf.result.observations[0]?.values.day).toBe(input.days[i]);
          return leaf.channel;
        }).join("/");
        if (c.combinator === "layer") return pair + "/overlay";
        const policy = [c.policy.position, c.policy.text].filter(Boolean).join("/");
        return [pair, c.partition, c.parts.length === 1 ? "together" : "separate", policy].join("/");
      });
      expect(observed.sort()).toEqual(expected.sort());
      const supported = search.candidates.flatMap(({ composite: c, readback }) => {
        if (c.combinator !== "facet" || c.partition !== "warehouse" || readback.kind !== "selected"
          || c.parts.length !== 1) return [];
        const part = c.parts[0];
        if (part?.kind !== "composite" || part.composite.combinator !== "layer") return [];
        const channels = Object.keys(part.composite.sharing);
        return channels.filter(ch => c.policy[ch as "position" | "text"] === "shared");
      });
      expect(supported.sort()).toEqual(plan[name].singleChannelPairedShared);
      expect(result.status).toBe(name === "both" ? "unproven" : name === "neither" ? "unsupported" : "selected");
      if (result.status === "selected") {
        expect(readLots(result.artifact)?.rows.map(row => row.change)).toEqual([3, -7]);
      }
    }
  } finally {
    spy.mockRestore();
  }
});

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
