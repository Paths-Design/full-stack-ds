import * as z from "zod";
import { Name, RelationalStructure } from "./relation-model.js";
import type { Row } from "./projection.js";

const Scalar = z.union([z.string(), z.number()]);
const Link = z.tuple([z.array(Scalar).min(1), Scalar]);
const Binding = z.strictObject({
  with: Name, field: Name, take: Name,
  cardinality: z.enum(["one-to-one", "many-to-one"]),
  evidence: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("compute") }),
    z.strictObject({ kind: z.literal("supplied"), complete: z.boolean(), links: z.array(Link).optional() }),
  ]),
});
const Request = z.strictObject({
  structure: RelationalStructure,
  rows: z.record(Name, z.array(z.record(Name, Scalar))),
  from: Name,
  slice: z.strictObject({ field: Name, value: Scalar }).optional(),
  bindings: z.array(Binding).min(1),
});
type Pair = z.infer<typeof Link>;
type Selected = {
  kind: "selected";
  relation: string;
  structure: RelationalStructure;
  rows: Row[];
  matches: Record<string, Pair[]>;
  bindings: z.infer<typeof Binding>[];
  slice?: z.infer<typeof Request>["slice"];
};
type Failure = { kind: "refused" | "unproven" | "unsupported" | "empty"; reason: string };
const fail = (kind: Failure["kind"], reason: string): Failure => ({ kind, reason });
const counts = new WeakMap<Selected, Map<string, number>>();
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

/** Finite total lookup over a selected left grain and single-key right populations. */
export function resolveLookup(input: unknown): Selected | Failure {
  const parsed = Request.safeParse(input);
  if (!parsed.success) return fail("refused", parsed.error.message);
  const { structure, rows, from, bindings, slice } = parsed.data;
  const { relations } = structure;
  if (structure.peers || Object.values(relations).some(r => r.derivedBy))
    return fail("unsupported", "Expected base populations without peer assertions");
  if (!Object.hasOwn(relations, from) || Object.keys(rows).some(name => !Object.hasOwn(relations, name)))
    return fail("refused", "Undeclared population");
  const source = relations[from];
  if (Object.values(source.fields).some(f => f.bounds || f.whole))
    return fail("unsupported", "Cannot project dependent fields across this lookup");
  if (source.grain === "unknown") return fail("unproven", "Missing left grain");
  if (new Set(source.grain).size !== source.grain.length ||
      source.grain.some(k => !Object.hasOwn(source.fields, k)))
    return fail("refused", "Invalid left grain");
  if (slice && (!source.grain.includes(slice.field) || source.fields[slice.field].transformation !== "nominal"))
    return fail("refused", "Expected a nominal grain slice");
  const grain = source.grain.filter(k => k !== slice?.field);
  if (!grain.length) return fail("unsupported", "Empty result grain");
  const fields = { ...source.fields };
  if (slice) delete fields[slice.field];
  // Equality selection fixes one axis. No other prohibition is discharged.
  for (const [name, field] of Object.entries(fields)) {
    if (field.additivity?.kind !== "semi-additive") continue;
    const axes = field.additivity.nonAdditiveAlong;
    if (axes.some(axis => !source.grain.includes(axis)))
      return fail("refused", "Summation restriction outside the source grain");
    const remaining = axes.filter(axis => axis !== slice?.field);
    fields[name] = { ...field, additivity: remaining.length
      ? {kind:"semi-additive", nonAdditiveAlong:remaining} : {kind:"additive"} };
  }
  const population = Object.hasOwn(rows, from) ? rows[from] : undefined;
  let incompletePaths = !population;
  const selected: Row[] = [];
  const paths = new Map<string, Pair[0]>();
  for (const row of population ?? []) {
    if (Object.keys(row).some(k => !Object.hasOwn(source.fields,k))) return fail("refused", "Unknown left field");
    if (slice && !Object.hasOwn(row,slice.field)) { incompletePaths = true; continue; }
    if (slice && row[slice.field] !== slice.value) continue;
    if (grain.some(k => !Object.hasOwn(row,k))) { incompletePaths = true; continue; }
    const path = grain.map(k => row[k]);
    const id = JSON.stringify(path);
    if (paths.has(id)) return fail("refused", "Duplicate left grain");
    paths.set(id, path);
    const output = { ...row };
    if (slice) delete output[slice.field];
    selected.push(output);
  }
  let gap = incompletePaths;
  const matches: Record<string, Pair[]> = {};
  const totals = new Map<string, number>();
  for (const binding of bindings) {
    const { field, take, evidence, cardinality } = binding;
    if (binding.with === from || !Object.hasOwn(relations,binding.with) ||
        !Object.hasOwn(source.fields,field) || source.fields[field].transformation !== "nominal" ||
        field === slice?.field || Object.hasOwn(source.fields,take) || Object.hasOwn(fields,take))
      return fail("refused", "Invalid lookup binding or output collision");
    const right = relations[binding.with];
    if (right.grain === "unknown") return fail("unproven", "Missing right grain");
    if (right.grain.length !== 1) return fail("unsupported", "Expected one right key");
    const [key] = right.grain;
    if (right.fields[key]?.transformation !== "nominal" || !Object.hasOwn(right.fields,take) || take === key)
      return fail("refused", "Invalid right key or attribute");
    const attribute = right.fields[take];
    const count = attribute.transformation === "ratio";
    const allowed = count ? ["transformation","additivity","unit"] : ["transformation"];
    if (Object.keys(attribute).some(k => !allowed.includes(k)))
      return fail("unsupported", "Qualified lookup attribute");
    if (count ? attribute.additivity?.kind !== "additive" || attribute.unit?.units?.length !== 1 ||
      attribute.unit.perRow || attribute.unit.conversions || attribute.bounds || attribute.temporality
      : attribute.transformation !== "nominal")
      return fail("unsupported", "Expected a nominal attribute or a single-unit additive count");
    const table = new Map<Pair[1], Row>();
    const records = Object.hasOwn(rows,binding.with) ? rows[binding.with] : undefined;
    let incomplete = !records;
    for (const row of records ?? []) {
      if (Object.keys(row).some(k => !Object.hasOwn(right.fields,k))) return fail("refused", "Unknown right field");
      if (!Object.hasOwn(row,key)) { incomplete = true; continue; }
      if (table.has(row[key])) return fail("refused", "Duplicate right grain");
      table.set(row[key], row);
    }
    gap ||= incomplete;
    const links = new Map<string, Pair[1]>();
    if (evidence.kind === "supplied") {
      for (const [path, endpoint] of evidence.links ?? []) {
        const id = JSON.stringify(path);
        if (links.has(id) || path.length !== grain.length || (!incompletePaths && !paths.has(id)) ||
            (!incomplete && !table.has(endpoint))) return fail("refused", "Invalid supplied match");
        links.set(id, endpoint);
      }
      if (!evidence.complete || !evidence.links) gap = true;
    }
    const used = new Set<Pair[1]>();
    const pairs: Pair[] = [];
    let sum = 0;
    for (const row of selected) {
      const id = JSON.stringify(grain.map(k=>row[k]));
      if (evidence.kind === "supplied" && !links.has(id)) {
        if (evidence.complete && evidence.links) return fail("refused", "Missing match in complete evidence");
        gap = true;
      }
      if (!Object.hasOwn(row,field)) { gap = true; continue; }
      const endpoint = row[field];
      if (links.has(id) && links.get(id) !== endpoint) return fail("refused", "Match contradicts binding");
      const repeated = used.has(endpoint);
      if (repeated && cardinality === "one-to-one") return fail("refused", "Repeated right endpoint");
      used.add(endpoint);
      const match = table.get(endpoint);
      if (!match && !incomplete) return fail("refused", "Unknown right endpoint");
      if (!match || !Object.hasOwn(match,take)) { gap = true; continue; }
      const value = match[take];
      if (count) {
        if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
          return fail("refused", "Invalid count");
        if (!repeated) sum += value;
        if (!Number.isSafeInteger(sum)) return fail("unsupported", "Inexact distinct sum");
      }
      pairs.push([paths.get(id)!,endpoint]);
      row[take] = value;
    }
    if (count) totals.set(take,sum);
    matches[take] = pairs;
    // A right-side count may repeat. It carries no additive license at the left grain.
    fields[take] = count ? { transformation:"ratio", unit:attribute.unit, additivity:{kind:"non-additive"} } : attribute;
  }
  if (gap) return fail("unproven", "Incomplete lookup evidence");
  if (!selected.length) return fail("empty", "No selected observations");
  const result: Selected = freeze({
    kind:"selected", relation:from, structure:{relations:{[from]:{grain,fields}}},
    rows:selected, matches, bindings, slice,
  });
  counts.set(result,totals);
  return result;
}

/** Count once per matched right key, even when several left paths select it. */
export function distinctLookupCount(result: Selected, field: string): number {
  const total = counts.get(result)?.get(field);
  if (total === undefined) throw Error("Expected an issued lookup count");
  return total;
}
