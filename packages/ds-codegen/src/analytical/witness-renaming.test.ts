import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("attributes a reordered subtotal to order under independent owner and field renaming", () => {
  const output = execFileSync(process.execPath, [
    "--import", "./packages/ds-tokens/node_modules/tsx/dist/loader.mjs",
    "scripts/analytical-inventory/witness-renaming/replay.mjs",
  ], { cwd: resolve(import.meta.dirname, "../../../.."), encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  const report = JSON.parse(output);
  expect(report.failures).toEqual([]);
  expect(report.renaming.summary).toEqual({ orderAccepted: 16, incidenceAccepted: 0 });
  expect(report.summary).toEqual({
    trials: 144, rejected: 32, judged: 112, collateral: 28, correctToWrong: 4, wrongToCorrect: 4,
  });
  const changed = report.trials.find((t: { id: string }) =>
    t.id === "aggregate-to-grain/orchard/orchard/1/correct");
  expect(changed.original.signature).toEqual([]);
  expect(changed.incidence.signature).toEqual([
    ["orchard", "REL_GRAIN_SUBTOTAL_MISMATCH", "schema"],
    ["quay", "REL_GRAIN_SUBTOTAL_MISMATCH", "schema"],
  ]);
});
