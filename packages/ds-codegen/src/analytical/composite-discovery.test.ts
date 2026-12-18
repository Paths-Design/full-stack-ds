import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { RelationalStructure } from "./relation-model.js";
import { EXPERIMENT_TARGET, qualifyRelation } from "./projection.js";
import type { Channel } from "./projection.js";
import { discoverComposites } from "./composite-discovery.js";

function request(channels: Channel[] = ["position"]) {
  const quantity = { transformation: "ratio", unit: { units: ["u"] } };
  const structure = RelationalStructure.parse({ relations: { r: { grain: ["x"], fields: {
    x: { transformation: "nominal" }, a: quantity, b: quantity,
  } } } });
  const result = qualifyRelation(structure, "r", [{ x: "one", a: 2, b: 5 }]);
  return { structure, inventory: EXPERIMENT_TARGET, limit: 5, readings: ["a", "b"].map(field => ({ result, field, channels })) };
}

describe("comparison discovery from qualified results", () => {
  it("matches every frozen tree and disposition through the workspace consumer", () => {
    const root = resolve(import.meta.dirname, "../../../..");
    const report = JSON.parse(execFileSync(process.execPath, [
      "--import", "./packages/ds-tokens/node_modules/tsx/dist/loader.mjs",
      "scripts/analytical-inventory/composite-discovery/replay.mjs",
    ], { cwd: root, encoding: "utf8", maxBuffer: 4_000_000 }));
    expect(report.failures).toEqual([]);
    expect(report.cases.holdout.actual["PPP:L012@0+"]).toEqual(["selected", "selected"]);
    expect(report.cases.holdout.actual["PPP:L01/2@0+"]).toEqual(["selected", "unsupported"]);
    expect(report.cases.shifted.actual["PP:L01@0+"]).toEqual(["selected", "unproven"]);
    expect(report.cases.noBudget.actual["PP:[L01@0+]"]).toEqual(["refused", "refused"]);
  });

  it("separates empty domains, incomplete prefixes, invalid limits and exact exhaustion", () => {
    expect(discoverComposites(request([]))).toEqual({ complete: true, candidates: [] });
    expect(discoverComposites({ ...request(), limit: 0 })).toEqual({ complete: false, candidates: [] });
    for (const limit of [-1, 0.5, Infinity, NaN]) expect(() => discoverComposites({ ...request(), limit })).toThrow(/limit/);
    expect(() => discoverComposites({ ...request(), readings: [] })).toThrow(/two readings/);
    const exact = discoverComposites(request());
    expect(exact.complete).toBe(true);
    expect(exact.candidates).toHaveLength(5);
    const prefix = discoverComposites({ ...request(), limit: 4 });
    expect(prefix.complete).toBe(false);
    expect(prefix.candidates.map(c => c.composite)).toEqual(exact.candidates.slice(0, 4).map(c => c.composite));
  });

  it("preserves one shared result and keeps requested channels distinct from target supply", () => {
    const input = request(["position", "position"]);
    const found = discoverComposites(input);
    expect(found.candidates).toHaveLength(5);
    const { readback, metric } = found.candidates[0]!;
    if (readback.kind !== "selected") throw new Error("readback missing");
    expect(readback.program.carrier.datasets).toHaveLength(1);
    expect(metric.kind).toBe("unsupported");
    expect(discoverComposites(request(["hue"])).candidates.map(c => c.readback.kind)).toEqual(Array(5).fill("refused"));
    expect(discoverComposites(request(["angle"])).candidates.map(c => c.readback.kind)).toEqual(Array(5).fill("unproven"));
    const absent = discoverComposites({ ...input, inventory: { ...input.inventory, channels: [] } });
    expect(absent.candidates.map(c => c.readback.kind)).toEqual(Array(5).fill("unsupported"));
  });
});
