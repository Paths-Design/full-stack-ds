/**
 * A snapshot distribution over a declared population. The roster enumerates
 * required contributions independently of the measurements. Its absence
 * cannot certify coverage. Grain is interval endpoints, including empty bins.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as z from "zod";
import { Name, RelationalStructure } from "./relation-model.js";
import { bindOperation, evaluateWithTotal, judgeOperation, qualifyRelation, type Row } from "./projection.js";

const Scalar = z.union([z.string(), z.number()]);
type Key = z.infer<typeof Scalar>;
const Bindings = z.strictObject({
  source: z.strictObject({ relation: Name, snapshot: Name, at: Scalar, entity: Name, part: Name, measure: Name }),
  entities: z.strictObject({ relation: Name, key: Name, parent: Name }),
  parts: z.strictObject({ relation: Name, key: Name, unit: Name }),
  roster: z.strictObject({ relation: Name, entity: Name, part: Name }),
});

export const IntervalViewFile = z.strictObject({
  structure: RelationalStructure,
  binds: Bindings,
  intervals: z.strictObject({
    closure: z.enum(["left-closed", "right-closed"]).optional(),
    cuts: z.array(z.number()).min(2).optional(),
  }),
  rows: z.record(Name, z.array(z.record(Name, Scalar.nullable()))),
});

export function renderIntervalSchema(): string {
  const schema = z.toJSONSchema(IntervalViewFile, { target: "draft-7", reused: "inline", unrepresentable: "throw" });
  return JSON.stringify({ ...schema, $id: "interval-view.schema.json" }, null, 2) + "\n";
}

const defaultFile = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ds-contracts/analytical-fixtures/interval-view.json");
export function loadIntervalView(file = defaultFile) {
  return IntervalViewFile.parse(JSON.parse(readFileSync(file, "utf8")));
}

type Bin = { lower: number; upper: number; count: number; members: Key[]; density: number };
export type IntervalResult = {
  kind: "qualified";
  grain: ["lower", "upper"];
  binds: z.infer<typeof Bindings>;
  closure: "left-closed" | "right-closed";
  unit: string;
  densityUnit: { numerator: string; denominator: string };
  groups: { key: Key; value: number; parent: string }[];
  /** Canonical typed pairs from the independently supplied coverage witness. */
  contributions: [Key, Key][];
  total: number;
  bins: Bin[];
};
type Failure = { kind: "refused" | "unproven" | "empty"; reason: string };
const refuse = (reason: string): Failure => ({ kind: "refused", reason });
const missing = (reason: string): Failure => ({ kind: "unproven", reason });
const pair = (entity: Key, part: Key) => JSON.stringify([entity, part]);

// Only freshly derived values can authorize a projection. A serialized result
// is an observation. Requalify its original input to authorize another run.
const issued = new WeakSet<IntervalResult>();
export const isIssuedInterval = (value: IntervalResult) => issued.has(value);

function lock(value: unknown): void {
  if (value && typeof value === "object") {
    Object.values(value).forEach(lock);
    Object.freeze(value);
  }
}

export function deriveIntervals(input: unknown): IntervalResult | Failure {
  const parsed = IntervalViewFile.safeParse(input);
  if (!parsed.success) return refuse(parsed.error.message);
  const { structure, binds, intervals: { cuts, closure } } = parsed.data;
  // A valid field or relation name can also be an Object prototype member.
  // Absence must survive lookup at both levels, including in qualification.
  const rows: typeof parsed.data.rows = Object.create(null);
  for (const [name, population] of Object.entries(parsed.data.rows)) {
    rows[name] = population.map(row => Object.assign(Object.create(null), row));
  }
  const { source: s, entities: e, parts: p, roster: r } = binds;
  if (!closure) return refuse("REL_BIN_CLOSURE_UNDECLARED");
  const bins: Bin[] = [];
  if (cuts) {
    for (let i = 1; i < cuts.length; i++) {
      const lower = cuts[i - 1], upper = cuts[i];
      if (!(upper > lower) || !Number.isFinite(upper - lower)) return refuse("Invalid interval width");
      bins.push({ lower, upper, count: 0, members: [], density: 0 });
    }
  }

  // Resolve each role against its own declared grain before projecting any rows.
  const roles: [string, string[], string?][] = [
    [s.relation, [s.snapshot, s.entity, s.part], s.measure],
    [e.relation, [e.key], e.parent], [p.relation, [p.key], p.unit],
    [r.relation, [r.entity, r.part]],
  ];
  const gaps = new Set<string>();
  const incompleteKeys = new Set<string>();
  for (const [name, keys, field] of roles) {
    if (!Object.hasOwn(structure.relations, name)) return refuse("Unknown relation " + name);
    const rel = structure.relations[name];
    if (rel.derivedBy) return refuse("Expected source relation " + name);
    if (new Set(keys).size !== keys.length || keys.some(k => !Object.hasOwn(rel.fields, k)) ||
        (field && (keys.includes(field) || !Object.hasOwn(rel.fields, field)))) return refuse("Invalid field binding on " + name);
    if (field && name !== s.relation && rel.fields[field].transformation !== "nominal") return refuse("Expected nominal reference field");
    if (!Array.isArray(rel.grain)) {
      gaps.add("Missing grain on " + name);
      continue;
    }
    if (keys.length !== rel.grain.length || keys.some(k => !rel.grain.includes(k))) return refuse("Invalid grain on " + name);
    if (!Object.hasOwn(rows, name)) gaps.add("Missing population " + name);
    for (const decl of Object.values(rel.fields)) {
      if (decl.bounds && (!Object.hasOwn(rel.fields, decl.bounds.lower) || !Object.hasOwn(rel.fields, decl.bounds.upper)))
        return refuse("Unknown bounds field");
    }
    const qualified = qualifyRelation(structure, name, rows[name]);
    if (qualified.identity.gaps.length) incompleteKeys.add(name);
    if (qualified.identity.duplicates.length) return refuse("Duplicate key on " + name);
    if (qualified.judgment.boundsViolations.length) return refuse("Contradicted bounds");
    if (qualified.identity.gaps.length || qualified.judgment.evidenceGaps.length) gaps.add("Incomplete observation on " + name);
  }
  const rel = structure.relations[s.relation];
  const measure = rel.fields[s.measure];
  if (measure.additivity?.kind === "semi-additive" &&
      measure.additivity.nonAdditiveAlong.some(field => ![s.snapshot, s.entity, s.part].includes(field)))
    return refuse("Unknown non-additive dimension");
  if (!measure.additivity) gaps.add("Missing additivity for contributions");
  if (measure.transformation !== "ratio" || measure.cyclic || measure.proportion || measure.index)
    return refuse("Expected linear ratio counts");
  const units = measure.unit?.units;
  const unit = units?.[0];
  if (!unit) gaps.add("Unknown measure unit");
  if (units && units.length > 1) return refuse("Incompatible measure units");

  // Fixing a snapshot removes one dimension by selection. It must never
  // become an additional dimension of the summation.
  const slice = { relations: { [s.relation]: { ...rel, grain: [s.entity, s.part] } } };
  const op = bindOperation(slice, { relation: s.relation, field: s.measure, op: "sum", along: [s.part] });
  const verdict = judgeOperation(slice, op);
  if (verdict.kind === "refused") return refuse(verdict.reason);
  if (verdict.kind === "unproven") gaps.add(verdict.reason);

  const parents = new Map<Key, string>();
  const denominations = new Map<Key, string>();
  for (const [name, key, attr, index] of [
    [e.relation, e.key, e.parent, parents], [p.relation, p.key, p.unit, denominations],
  ] as const) {
    for (const row of rows[name] ?? []) {
      const id = row[key], label = row[attr];
      if (id == null || label == null) gaps.add("Incomplete reference " + name);
      else if (typeof label !== "string" || !label.length) return refuse("Invalid reference attribute");
      else index.set(id, label);
    }
  }
  const required = new Set<string>();
  const contributions = new Map<string, [Key, Key]>();
  const covered = new Set<Key>();
  for (const row of rows[r.relation] ?? []) {
    const entity = row[r.entity], part = row[r.part];
    if (entity == null || part == null) continue;
    if (rows[e.relation] && !incompleteKeys.has(e.relation) && !parents.has(entity) && !rows[e.relation].some(t => t[e.key] === entity))
      return refuse("Roster outside entity universe");
    if (rows[p.relation] && !incompleteKeys.has(p.relation) && !denominations.has(part) && !rows[p.relation].some(t => t[p.key] === part))
      return refuse("Unknown roster part");
    if (unit && denominations.has(part) && denominations.get(part) !== unit) return refuse("Incompatible part unit");
    required.add(pair(entity, part));
    contributions.set(pair(entity, part), [entity, part]);
    covered.add(entity);
  }
  for (const id of parents.keys()) if (!covered.has(id)) gaps.add("Incomplete roster");

  const selected: Row[] = [];
  for (const row of rows[s.relation] ?? []) {
    if (row[s.snapshot] !== s.at) continue;
    const entity = row[s.entity], part = row[s.part], value = row[s.measure];
    if (unit && part != null && denominations.has(part) && denominations.get(part) !== unit)
      return refuse("Incompatible part unit");
    if (entity == null || part == null) continue;
    if (rows[r.relation] && !required.delete(pair(entity, part)) &&
        !rows[r.relation].some(t => (t[r.entity] == null || t[r.entity] === entity) &&
          (t[r.part] == null || t[r.part] === part)))
      return refuse("Observation outside roster");
    if (value == null) gaps.add("Missing measurement");
    else if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) return refuse("Invalid exact count");
    else {
      // Qualification of the selected population needs the same endpoint
      // observations as qualification of the source. Keep all supplied scalars.
      const observation: Row = Object.create(null);
      for (const [field, scalar] of Object.entries(row)) {
        if (scalar !== null) observation[field] = scalar;
      }
      selected.push(observation);
    }
  }
  if (required.size) gaps.add("Missing required contribution");
  if (!unit || gaps.size) return missing([...gaps].join(", "));
  if (!cuts) return missing("Missing numerical cuts");
  if (!selected.length) return { kind: "empty", reason: "Explicit empty universe and roster" };

  // All contributions have passed the snapshot predicate and roster.
  // Only that fixed dimension can be discharged by selection.
  const totalSlice = structuredClone(slice);
  const count = totalSlice.relations[s.relation].fields[s.measure];
  if (count.additivity?.kind === "semi-additive") {
    const remaining = count.additivity.nonAdditiveAlong.filter(d => d !== s.snapshot);
    count.additivity = remaining.length ? { kind: "semi-additive", nonAdditiveAlong: remaining } : { kind: "additive" };
  }
  const evaluated = evaluateWithTotal(totalSlice, op, selected);
  if (evaluated.kind === "refused") return refuse(evaluated.reason);
  if (evaluated.kind === "unproven") return missing(evaluated.reason);
  const { result } = evaluated;
  if (!Number.isSafeInteger(result.total)) return refuse("Total exceeds exact precision");
  const groups: IntervalResult["groups"] = [];
  for (const { key, value } of result.groups) {
    if (typeof key !== "number" && typeof key !== "string") return refuse("Expected scalar identity");
    const parent = parents.get(key);
    if (parent === undefined) return missing("Missing entity parent");
    groups.push({ key, value, parent });
    const target = bins.find(({ lower, upper }) => closure === "left-closed"
      ? lower <= value && value < upper : lower < value && value <= upper);
    if (!target) return refuse("Interval domain excludes a measurement");
    target.members.push(key);
    target.count++;
  }
  for (const bin of bins) {
    bin.density = bin.count / (bin.upper - bin.lower);
    if (!Number.isFinite(bin.density)) return refuse("Unrepresentable density");
  }
  const qualified: IntervalResult = { kind: "qualified", grain: ["lower", "upper"], binds, closure, unit,
    contributions: [...contributions.keys()].sort().map(id => contributions.get(id)!),
    densityUnit: { numerator: e.relation, denominator: unit }, groups, total: result.total, bins };
  lock(qualified);
  issued.add(qualified);
  return qualified;
}
