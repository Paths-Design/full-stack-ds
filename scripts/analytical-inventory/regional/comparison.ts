import { resolveLookup } from "../../../packages/ds-codegen/src/analytical/bound-lookup.js";
import { discoverComposites } from "../../../packages/ds-codegen/src/analytical/composite-discovery.js";
import { lowerSelectedComposite } from "../../../packages/ds-codegen/src/analytical/composite-selection.js";
import type { CompositeReadbackArtifact } from "../../../packages/ds-codegen/src/analytical/composite-artifacts.js";
import { qualifyRelation } from "../../../packages/ds-codegen/src/analytical/projection.js";
import { isRegionalSnapshot, regionalRequest, regionalSource } from "./source.js";

export type ComparisonUpload = { kind: "comparison"; result:
  | { status: "selected"; artifact: CompositeReadbackArtifact; considered: number }
  | { status: "refused" | "unproven" | "unsupported" | "empty" | "incomplete"; reason: string }
};

export function compareLots(file: unknown, limit = 128, supply?: readonly ("position" | "text")[]): ComparisonUpload["result"] {
  const invalid = { status: "refused", reason: "Expected one regional comparison with two distinct days" } as const;
  if (!file || typeof file !== "object" || !("days" in file) || "day" in file) return invalid;
  const { days, ...source } = file;
  if (!Array.isArray(days) || days.length !== 2 || days[0] === days[1]) return invalid;
  const snapshots = [];
  for (const day of days) {
    const input = { ...source, day };
    if (!isRegionalSnapshot(input)) return invalid;
    const selected = resolveLookup(regionalRequest(input));
    if (selected.kind !== "selected") return { status: selected.kind, reason: selected.reason };
    if (selected.slice?.field !== "day" || selected.slice.value !== day) return invalid;
    if (selected.rows.some(row => row.unit !== "items")) {
      return { status: "refused", reason: "Observation unit contradicts measure unit" };
    }
    snapshots.push({ selected, date: selected.slice.value });
  }

  // Day identifies a reading. Including it in the lot key would prevent alignment.
  const structure = structuredClone(snapshots[0]!.selected.structure);
  structure.relations.stock!.fields.day = regionalSource.relations.stock!.fields.day!;
  const search = discoverComposites({
    structure, limit, inventory: { id: "regional", spaces: ["cartesian"], channels: supply ? [...supply] : ["position", "text"] },
    readings: snapshots.map(({ selected, date }) => ({
      result: qualifyRelation(structure, selected.relation, selected.rows.map(row => ({ ...row, day: date }))),
      field: "quantity", channels: supply ? ["position", "text"] : ["position"],
    })),
  });
  if (!search.complete) return { status: "incomplete", reason: "Comparison search limit reached" };
  // One aligned comparison per warehouse under a common scale across warehouses.
  const matches = search.candidates.filter(({ composite: c, readback }) => {
    if (readback.kind === "unsupported" || c.combinator !== "facet" || c.partition !== "warehouse"
      || c.parts.length !== 1) return false;
    const group = c.parts[0];
    if (group?.kind !== "composite" || group.composite.combinator !== "layer") return false;
    const [left, right] = group.composite.parts;
    return left?.kind === "qualified" && right?.kind === "qualified" && left.channel === right.channel
      && c.policy[left.channel] === "shared" && group.composite.sharing[left.channel] === "shared";
  });
  if (!matches.length) return { status: "unsupported", reason: "No supported shared warehouse comparison" };
  if (matches.length !== 1) return { status: "unproven", reason: "No unique shared warehouse comparison" };
  const { readback } = matches[0]!;
  if (readback.kind !== "selected") return {
    status: readback.kind === "nothing-to-realize" ? "empty" : readback.kind, reason: readback.reason,
  };
  const artifact = lowerSelectedComposite(readback.program);
  if (artifact.kind !== "composite-readback") throw new Error("Expected lot readback");
  return { status: "selected", artifact, considered: search.candidates.length };
}
