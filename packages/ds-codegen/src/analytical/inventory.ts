import { RelationalStructure } from "./relation-model.js";
import { bindOperation, enumerate, evaluateOperation, judgeOperation, lower, qualifyRelation } from "./projection.js";
import type { Row, TargetInventory, Task } from "./projection.js";

export interface InventoryCase {
  name: string;
  status: "selected" | "refused" | "unproven" | "unsupported" | "empty";
  reason: string;
  metric: boolean;
  unit: string;
  rows: { region: string; key: string | number; value: number; extent: number; text: string }[];
  scale: number;
  task: Task;
  choices: string[];
}

export interface ComparisonRequest {
  name: string;
  structure: RelationalStructure;
  relation: string;
  population?: Row[];
  measure: string;
  /** Optional nominal field carrying each observation's unit for this measure. */
  unitField?: string;
  by: string;
  parent: string;
  filter?: string;
  order: "ascending" | "descending";
  task: Task;
  target: TargetInventory;
}

// Each declaration describes one snapshot. Only the remaining grain columns
// may be collapsed, and their additivity is judged before reading the rows.
export function compareSnapshot(request: ComparisonRequest): InventoryCase {
  const { name, relation, population, by, measure, parent, task, target } = request;
  const empty = (status: Exclude<InventoryCase["status"], "selected">, reason: string): InventoryCase =>
    ({ name, status, reason, task, scale: 0, metric: false, unit: "", choices: [], rows: [] });
  const parsed = RelationalStructure.safeParse(request.structure);
  if (!parsed.success) return empty("refused", parsed.error.message);
  const structure = parsed.data;
  const rel = structure.relations[relation];
  if (task !== "magnitude-comparison") return empty("unsupported", "Unsupported comparison task");
  if (request.order !== "ascending" && request.order !== "descending") return empty("refused", "Unknown order");
  if (!rel || !rel.fields?.[parent] || !rel.fields[measure] || !rel.fields[by]) return empty("refused", "Unknown binding");
  if (!Array.isArray(rel.grain)) return empty("unproven", "Missing grain");
  if (!rel.grain.includes(by) || rel.grain.includes(measure)) return empty("refused", "Invalid comparison grain");
  if (rel.grain.some(field => !rel.fields?.[field])) return empty("refused", "Unknown grain field");
  if (rel.fields[measure].transformation !== "ratio") return empty("refused", "A stock count requires a ratio measure");
  if (rel.fields[parent].transformation !== "nominal" || parent === by) return empty("refused", "Expected a separate nominal parent");
  for (const field of Object.values(rel.fields)) {
    if (field.bounds && (!rel.fields[field.bounds.lower] || !rel.fields[field.bounds.upper]))
      return empty("refused", "Unknown endpoint");
  }
  const admitted = bindOperation(structure, { relation, field: measure, op: "sum", along: rel.grain.filter(g => g !== by) });
  const judgment = judgeOperation(structure, admitted);
  if (judgment.kind !== "admitted") return empty(judgment.kind, judgment.reason);
  const units = judgment.facts.measure.unit?.units;
  if (!units || units.length !== 1) return empty("unproven", "One declared unit required");
  const unit = units[0];
  const own = (row: Row, field: string) => Object.prototype.hasOwnProperty.call(row, field);
  if (request.unitField !== undefined) {
    const field = request.unitField;
    if (rel.fields[field]?.transformation !== "nominal" || [by, parent, ...admitted.along].includes(field))
      return empty("refused", "Expected a separate nominal unit field");
    let incomplete = false;
    for (const row of population ?? []) {
      if (!own(row, field) || typeof row[field] !== "string" || !row[field]) incomplete = true;
      else if (row[field] !== unit) return empty("refused", "Observation unit contradicts measure unit");
    }
    if (incomplete) return empty("unproven", "Missing observation unit");
  }
  if (population?.some(row => ![...admitted.along, by, parent, measure].every(field => own(row, field))))
    return empty("unproven", "Missing observation binding");
  const source = qualifyRelation(structure, relation, population);
  if (source.judgment.boundsViolations.length) return empty("refused", "Contradicted bounds");
  if (source.judgment.evidenceGaps.length) return empty("unproven", "Missing bounds evidence");
  if (source.identity.duplicates.length) return empty("refused", "Duplicate observation");
  if (!population || source.identity.gaps.length) return empty("unproven", "Missing population or key");
  const parents = new Map<string | number, string>();
  for (const row of population) {
    const region = row[parent], value = row[measure];
    if (typeof region !== "string" || typeof value !== "number" || !Number.isFinite(value))
      return empty("unproven", "Missing parent or finite quantity");
    if (value < 0 || !Number.isSafeInteger(value)) return empty("refused", "Expected nonnegative whole counts");
    if (parents.has(row[by]) && parents.get(row[by]) !== region) return empty("refused", "Ambiguous parent");
    parents.set(row[by], region);
  }
  const selected = population.filter(row => request.filter === undefined || row[parent] === request.filter);
  if (!selected.length) return empty("empty", "No observations");
  const candidates = enumerate({ structure, admitted, task, inventory: target });
  if (!candidates.support.supported) return empty("unsupported", "Unsupported comparison task");
  const result = evaluateOperation(admitted, selected);
  if (result.groups.some(group => !Number.isSafeInteger(group.value))) return empty("unsupported", "Count exceeds exact precision");
  const scale = 2;
  const outputs = candidates.retained.map(program => lower(program, result, scale));
  const table = outputs.find(o => o.kind === "readback");
  const graphic = outputs.find(o => o.kind === "metric");
  if (!table) return empty("unsupported", "Target lacks supported readback");
  const choices = outputs.flatMap(o => o.kind === "unrealized" ? [] : [o.kind]);
  const extents = new Map(graphic?.output.entries.map(entry => [entry.key, entry.extent]));
  const rows: InventoryCase["rows"] = [];
  for (const entry of table.output.entries) {
    const { key, value } = entry;
    if (typeof key !== "string" && typeof key !== "number") throw new Error("Expected scalar grain");
    const region = parents.get(key);
    if (region === undefined) throw new Error("Lost parent binding");
    const extent = extents.get(key) ?? 0;
    if (graphic && (!extents.has(key) || extent / scale !== value)) throw new Error("Metric and readback disagree");
    // Keep literal strings out of the type-prefix and separator vocabulary.
    const literal = (s: string) => /^[\p{L}\p{N}_.-]+$/u.test(s) ? s
      : JSON.stringify(s).replace(/ {2,}/g, spaces => "\\u0020".repeat(spaces.length));
    const label = typeof key === "number" ? "number " + key
      : !Number.isNaN(Number(key)) ? "string " + literal(key) : literal(key);
    rows.push({ key, region, value, extent, text: literal(region) + " / " + label + ": " + value + " " + unit });
  }
  rows.sort((a, b) => (request.order === "ascending" ? 1 : -1) * (a.value - b.value));
  return { name, task, unit, choices, rows, scale, status: "selected", metric: !!graphic,
    reason: graphic ? "" : "Metric unsupported by target" };
}
