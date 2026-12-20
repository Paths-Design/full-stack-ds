import { isDeepStrictEqual } from "node:util";
import * as z from "zod";
import { checkDerivations } from "./derivation.js";
import { bindOperation, evaluateOperation, judgeOperation, qualifyRelation, type Row } from "./projection.js";
import { AggregateAssertion, Evidence, Name, RelationalStructure } from "./relation-model.js";
import { normalizeObservation } from "./structure.js";

const Request = z.strictObject({
  structure: RelationalStructure,
  result: Name,
  assertion: AggregateAssertion,
  evidence: Evidence.optional(),
});

type Key = string | number;
type Leaf = { key: Key; value: number };
type Hierarchy = {
  kind: "selected";
  source: string;
  relation: string;
  result: string;
  levels: readonly string[];
  field: string;
  unit: string;
  groups: readonly { key: Key; total: number; leaves: readonly Leaf[] }[];
};
type Failure = { kind: "refused" | "unproven" | "unsupported" | "empty"; reason: string };
const fail = (kind: Failure["kind"], reason: string): Failure => ({ kind, reason });
const issued = new WeakSet<Hierarchy>();
const owns = (record: object, name: string) => Object.prototype.hasOwnProperty.call(record, name);

function compare(a: Key, b: Key): number {
  if (typeof a !== typeof b) return typeof a === "number" ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A nested subtotal follows a declared result back to a single base population. */
export function deriveHierarchy(input: unknown): Hierarchy | Failure {
  const parsed = Request.safeParse(input);
  if (!parsed.success) return fail("refused", parsed.error.message);
  const { structure, assertion, result, evidence } = parsed.data;
  const { relations } = structure;
  const subtotal = relations[result];
  const aggregate = subtotal?.derivedBy;
  if (aggregate?.kind !== "aggregate-to-grain" || aggregate.from !== assertion.relation)
    return fail("refused", "Expected a subtotal bound to the asserted relation");
  const nested = relations[aggregate.from];
  const nest = nested?.derivedBy;
  if (nest?.kind !== "nest") return fail("refused", "Expected a nested input");
  const source = relations[nest.from];
  if (!owns(relations, nest.from) || source.derivedBy) return fail("refused", "Expected a base relation");
  if (Object.entries(relations).some(([name, r]) => r.derivedBy && name !== result && name !== aggregate.from))
    return fail("unsupported", "Additional derivations outside the subtotal chain");
  for (const name of Object.keys(evidence?.rows ?? {})) {
    if (!owns(relations, name) || relations[name].derivedBy)
      return fail("refused", "Only declared base populations can supply rows");
  }
  const findings = checkDerivations(structure, evidence);
  for (const f of findings) if (f.kind === "diagnostic") return fail("refused", f.code ?? f.detail);
  for (const f of findings) if (f.kind === "obligation") return fail("unproven", f.term ?? f.detail);
  if (nest.levels.length !== 2 || aggregate.toGrain.length !== 1 || assertion.op !== "sum" ||
      assertion.nulls || assertion.uncertainty || evidence?.grainWitness)
    return fail("unsupported", "Two levels, one subtotal axis and a sum over observed counts required");
  const [parent, child] = nest.levels;
  const { field } = assertion;
  if (!Array.isArray(source.grain)) return fail("unproven", "Missing source grain");
  if (new Set([parent, child, field]).size !== 3 || source.grain.length !== 2 ||
      !nest.levels.every(k => source.grain.includes(k)) ||
      assertion.along?.length !== 1 || assertion.along[0] !== child)
    return fail("refused", "Summation must collapse the child axis of the declared grain");
  const quantity = source.fields[field];
  if (![parent, child, field].every(k => owns(source.fields, k)) || !isDeepStrictEqual(source.fields, nested.fields) ||
      !isDeepStrictEqual(subtotal.fields, { [parent]: source.fields[parent], [field]: quantity }))
    return fail("refused", "Field declarations disagree across the hierarchy");
  if (Object.keys(source.fields).length !== 3) return fail("unsupported", "Additional source fields");
  if (!nest.levels.every(k => source.fields[k]?.transformation === "nominal" && source.fields[k].key) ||
      quantity.transformation !== "ratio" || quantity.key || quantity.bounds || quantity.temporality)
    return fail("unsupported", "Nominal levels and a ratio count required");
  const operation = bindOperation(structure, assertion);
  const judgment = judgeOperation(structure, operation, evidence);
  if (judgment.kind !== "admitted") return fail(judgment.kind, judgment.reason);
  if (!isDeepStrictEqual(operation.resultGrain, aggregate.toGrain)) return fail("refused", "Wrong subtotal grain");
  if (!quantity.additivity) return fail("unproven", "Missing additivity");
  if (quantity.additivity.kind !== "additive") return fail("unsupported", "Requires additive counts");
  const units = quantity.unit?.units;
  if (!units?.length) return fail("unproven", "Missing unit");
  if (units.length !== 1 || quantity.unit?.conversions) return fail("unsupported", "Requires one unit");
  const unit = units[0];
  if (!evidence?.rows || !owns(evidence.rows, nest.from)) return fail("unproven", "Missing source population");
  const population = evidence.rows[nest.from];
  if (!population.length) return fail("empty", "Empty source population");
  const rows: Row[] = [];
  let missing = false;
  for (const inputRow of population) {
    const row: Row = {};
    for (const name of [parent, child, field]) {
      if (!owns(inputRow, name)) { missing = true; continue; }
      const observation = normalizeObservation(inputRow[name]);
      if (observation.unit !== undefined && (name !== field || observation.unit !== unit))
        return fail("refused", "Contradictory observation unit");
      const value = observation.value;
      if (value !== undefined && observation.null) return fail("refused", "Both observed and null");
      if (value === undefined || observation.null || (name === field && quantity.unit?.perRow && !observation.unit)) {
        missing = true;
        continue;
      }
      if (typeof value === "boolean" || (name === field && (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)))
        return fail("refused", "Invalid key or count");
      row[name] = value;
    }
    rows.push(row);
  }
  const qualified = qualifyRelation(structure, nest.from, rows);
  if (qualified.identity.duplicates.length || qualified.judgment.boundsViolations.length)
    return fail("refused", "Duplicate path or contradicted source");
  if (missing || qualified.identity.gaps.length || qualified.judgment.evidenceGaps.length)
    return fail("unproven", "Missing leaf evidence");
  const sums = evaluateOperation(operation, rows);
  const membership = new Map<Key, Leaf[]>();
  for (const row of rows) {
    const leaves = membership.get(row[parent]) ?? [];
    leaves.push(Object.freeze({ key: row[child], value: Number(row[field]) }));
    membership.set(row[parent], leaves);
  }
  const groups = [];
  for (const { key, value } of sums.groups) {
    if (typeof key !== "number" && typeof key !== "string") return fail("refused", "Unexpected group key");
    if (!Number.isSafeInteger(value)) return fail("unsupported", "Inexact subtotal");
    const leaves = membership.get(key)!;
    leaves.sort((a,b) => compare(a.key,b.key));
    groups.push(Object.freeze({ key, total: value, leaves: Object.freeze(leaves) }));
  }
  groups.sort((a,b) => compare(a.key,b.key));
  const output: Hierarchy = Object.freeze({
    kind: "selected", source: nest.from, relation: aggregate.from, result, field, unit,
    levels: Object.freeze(nest.levels), groups: Object.freeze(groups),
  });
  issued.add(output);
  return output;
}

function headings(result: Hierarchy) {
  if (!issued.has(result)) throw new Error("Expected an issued hierarchy");
  return { levels: result.levels, field: result.field, unit: result.unit };
}

export function hierarchyTable(result: Hierarchy) {
  return { ...headings(result), rows: result.groups.flatMap(g => g.leaves.map(l => [g.key, l.key, l.value, g.total] as const)) };
}

export function hierarchyTraversal(result: Hierarchy) {
  return { ...headings(result), stops: result.groups.flatMap(g => [
    [[g.key], g.total] as const, ...g.leaves.map(l => [[g.key, l.key], l.value] as const),
  ]) };
}
