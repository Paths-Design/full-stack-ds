import { deriveHierarchy, hierarchyTable, hierarchyTraversal } from "../../../packages/ds-codegen/src/analytical/hierarchy-result.js";

type Key = string | number;
type Line = [Key, Key, number];
type Result = ReturnType<typeof deriveHierarchy>;
export type HierarchyUpload = { kind: "hierarchy"; result:
  | Exclude<Result, { kind: "selected" }>
  | { kind: "selected"; source: string; table: ReturnType<typeof hierarchyTable>; walk: ReturnType<typeof hierarchyTraversal> }
};

const fields = new Set(["columns", "unit", "base", "other", "from", "op", "subtotal"]);
const identifier = (v: unknown): v is string => typeof v === "string" && v.length <= 128 && /^[a-z][a-z0-9_]*$/.test(v);
const key = (v: unknown) => typeof v === "string" ? v.length <= 128 : Number.isSafeInteger(v);
const population = (v: unknown): v is Line[] | undefined => v === undefined || (Array.isArray(v) && v.length <= 500 &&
  v.every(row => Array.isArray(row) && row.length === 3 && key(row[0]) && key(row[1]) && Number.isSafeInteger(row[2])));

// Construct the bounded declaration. The engine owns membership, order and sums.
export function hierarchyUpload(input: unknown): HierarchyUpload | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some(k => !fields.has(k))) return;
  const { columns, unit, from, op = "sum", base, other, subtotal } = input as Record<string, unknown>;
  if (!Array.isArray(columns) || columns.length !== 3 || !columns.every(identifier) || new Set(columns).size !== 3 ||
      !identifier(unit) || (from !== "base" && from !== "other") || (op !== "sum" && op !== "mean") ||
      !population(base) || !population(other) || (base?.length ?? 0) + (other?.length ?? 0) > 500) return;
  const [first, second, field] = columns;
  const axis = subtotal === undefined ? first : subtotal;
  if (axis !== first && axis !== second) return;
  const nominal = { transformation: "nominal", key: true };
  const count = { transformation: "ratio", unit: { units: [unit] }, additivity: { kind: "additive" } };
  const source = { grain: [first, second], fields: { [first]: nominal, [second]: nominal, [field]: count } };
  const rows = (lines: Line[]) => lines.map(([a,b,value]) => ({ [first]: a, [second]: b, [field]: value }));
  const result = deriveHierarchy({
    structure: { relations: {
      base: source, other: source,
      grouped: { ...source, derivedBy: { kind: "nest", from, levels: [first, second] } },
      totals: { grain: [axis], fields: { [axis]: nominal, [field]: count },
        derivedBy: { kind: "aggregate-to-grain", from: "grouped", toGrain: [axis] } },
    } },
    result: "totals",
    assertion: { kind: "aggregate", relation: "grouped", field, op, along: [axis === first ? second : first] },
    evidence: { rows: { ...(base && { base: rows(base) }), ...(other && { other: rows(other) }) } },
  });
  if (result.kind !== "selected") return { kind: "hierarchy", result };
  return { kind: "hierarchy", result: {
    kind: "selected", source: result.source, table: hierarchyTable(result), walk: hierarchyTraversal(result),
  } };
}
