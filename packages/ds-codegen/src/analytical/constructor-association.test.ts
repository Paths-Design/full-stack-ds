import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { expect, it } from "vitest";

interface Sample {
  ops: string[];
  result: { derivations: { subject: string; code: string }[] };
  rebuilt: Sample["result"];
  rotated: Sample["result"];
  coarse: { codes: string[] };
}
interface Trial {
  name: string;
  names: string[];
  summary: Record<string, number>;
  readings: { reduced: string[][][] };
  samples: Sample[];
}

it("reconstructs a nested result by argument role and exposes the owner lost by coarse comparison", () => {
  const report = JSON.parse(execFileSync(process.execPath, [
    "--import", "./packages/ds-tokens/node_modules/tsx/dist/loader.mjs",
    "scripts/analytical-inventory/constructor-association/replay.mjs",
  ], { cwd: resolve(import.meta.dirname, "../../../.."), encoding: "utf8", maxBuffer: 8 * 1024 * 1024 })) as {
    trials: Trial[]; failures: unknown[]; forecastMisses: { forecast: number; observed: number }[];
  };
  expect(report.failures).toEqual([]);
  expect(report.forecastMisses).toHaveLength(8);
  for (const miss of report.forecastMisses) expect([miss.forecast, miss.observed]).toEqual([3, 2]);
  const prefix = report.trials.find(t => t.name === "prefix" && t.names[0] === "red")!;
  expect(prefix.samples.map(s => s.result.derivations.map(d => d.subject).sort())).toEqual([
    ["blue"], ["red"], [], ["blue", "red"],
  ]);
  expect(prefix.samples[0]!.coarse.codes).toEqual(["REL_DERIVATION_DISCARDS_MEMBERSHIP"]);
  expect(prefix.samples[3]!.coarse.codes).toEqual(prefix.samples[0]!.coarse.codes);

  const interior = report.trials.filter(t => t.name === "interior");
  expect(interior).toHaveLength(2);
  for (const trial of interior) {
    expect(trial.summary).toMatchObject({
      liveStates: 8, withoutPairStates: 8, reducedStates: 4, namedStates: 8, anonymousStates: 1,
      subjectClasses: 8, coarseClasses: 3,
    });
    expect(trial.readings.reduced.map(group => group.length).sort()).toEqual([1, 1, 3, 3]);
    const sample = trial.samples.find(s => s.ops.join("/") === "project/aggregate-to-grain/aggregate-to-grain")!;
    const owner = (r: Sample["result"]) => r.derivations
      .filter(d => d.code === "REL_DERIVATION_DISCARDS_MEMBERSHIP").map(d => d.subject);
    expect(owner(sample.rebuilt)).toEqual(["north"]);
    expect(owner(sample.rotated)).toEqual(["west"]);
  }
});
