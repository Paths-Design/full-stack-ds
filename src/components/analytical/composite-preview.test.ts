import { describe, expect, it } from "vitest";
import { selectCompositeProgram, selectCompositeRealization, lowerSelectedComposite } from "../../../packages/ds-codegen/src/analytical/composite-selection.js";
import { decodeCompositeMetric } from "../../../packages/ds-codegen/src/analytical/composite-artifacts.js";
const wire = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

describe("expanded production qualification and selection", () => {
  it("admits distinct ranges, snapshots and nesting while retaining format-specific refusals", async () => {
    const { expandedCompositeInputs } = await import("../../../scripts/analytical-composite-preview.js");
    const results = expandedCompositeInputs().map(({ name, input }) => {
      const readback = selectCompositeProgram(input, { kind: "readback" });
      expect(readback.kind, name).toBe("selected");
      if (readback.kind !== "selected") throw new Error(name);
      const metric = selectCompositeRealization(readback.program, { kind: "metric" });
      if (metric.kind === "selected") {
        expect(metric.program.carrier).toBe(readback.program.carrier);
        const artifact = lowerSelectedComposite(metric.program);
        if (artifact.kind !== "composite-metric") throw new Error(name);
        expect(decodeCompositeMetric(wire(artifact))).toEqual(readback.program.carrier);
      }
      return [name, metric.kind, readback.program.carrier.datasets.length];
    });
    expect(results).toEqual([
      ["Two ranges", "selected", 1], ["Different endpoints", "selected", 2],
      ["Distinct snapshots", "selected", 2], ["Nested sharing", "selected", 2],
      ["Bare layer", "selected", 1], ["Free scale readback", "unsupported", 1],
      ["Conflicting endpoint readback", "unproven", 2],
    ]);
  });
});

it("binds the requested host and discovers unfamiliar bounded members from the relation", async () => {
  const { boundedComparison } = await import("../../../scripts/analytical-composite-preview.js");
  const { RelationalStructure } = await import("../../../packages/ds-codegen/src/analytical/relation-model.js");
  const measure = { transformation: "ratio", unit: { units: ["u"] } };
  const member = { ...measure, bounds: { lower: "min", upper: "max" } };
  const structure = RelationalStructure.parse({ relations: { sample: { grain: ["batch", "index"], fields: {
    batch: { transformation: "nominal" }, index: { transformation: "nominal" },
    min: measure, max: measure, p: member, q: member, r: member, spare: measure,
  } } } });
  const rows = [{ batch: "red", index: 1, min: 2, max: 9, p: 3, q: 5, r: 7, spare: 8 }];
  const task = { relation: "sample", by: "batch", sum: "q" };
  const input = boundedComparison(structure, rows, task);
  expect(input.composite).toMatchObject({ host: { operation: { field: "q", along: ["index"] } } });
  const selected = selectCompositeProgram(input, { kind: "metric" });
  if (selected.kind !== "selected") throw new Error(selected.reason);
  const layer = selected.program.carrier.judgment.parts.find(part => part.verdict.kind === "retained" && part.verdict.ranges?.length);
  expect(layer?.verdict).toMatchObject({ ranges: [{ lower: "min", upper: "max", members: ["p", "q", "r"] }] });
  expect(() => boundedComparison(structure, rows, { ...task, by: "spare" })).toThrow(/partition/);
  structure.relations.sample.fields!.q.additivity = { kind: "non-additive" };
  expect(() => boundedComparison(structure, rows, task)).toThrow(/forbid/);
});

it("requires complete comparison discovery even when a prefix contains a match", async () => {
  const { compositeWitnesses } = await import("../../../scripts/analytical-composite-preview.js");
  const witnesses = compositeWitnesses();
  for (const name of ["Bounded observations", "Renamed and reordered"]) {
    const item = witnesses.find(w => w.name === name);
    expect(item).toMatchObject({ status: "selected", metricStatus: "selected",
      discovery: { complete: true, considered: 18, eligible: 1 } });
    expect(item?.readback?.carrier.composition).toEqual(item?.metric?.carrier.composition);
  }
  const cut = witnesses.find(w => w.name === "Incomplete comparison");
  expect(cut).toMatchObject({ status: "incomplete", discovery: { complete: false, considered: 8, eligible: 1 } });
  expect(cut?.readback).toBeUndefined();
  expect(cut?.metric).toBeUndefined();
});
