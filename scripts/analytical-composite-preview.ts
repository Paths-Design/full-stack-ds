import { compareLots, type ComparisonUpload } from "./analytical-inventory/regional/comparison.js";
import { inventoryCases, tuesday } from "./analytical-inventory/cases.js";
import { hierarchyUpload, type HierarchyUpload } from "./analytical-inventory/hierarchy/upload.js";
import type { Connect, Plugin } from "vite";
import { compareSnapshot } from "../packages/ds-codegen/src/analytical/inventory.js";
import { resolveLookup } from "../packages/ds-codegen/src/analytical/bound-lookup.js";
import { isRegionalSnapshot, regionalRequest } from "./analytical-inventory/regional/source.js";
import type { InventoryCase } from "../packages/ds-codegen/src/analytical/inventory.js";
import { discoverComposites } from "../packages/ds-codegen/src/analytical/composite-discovery.js";
import type { DiscoveryRequest } from "../packages/ds-codegen/src/analytical/composite-discovery.js";
import type { CompositeSelection } from "../packages/ds-codegen/src/analytical/composite-selection.js";
import { RelationalStructure } from "../packages/ds-codegen/src/analytical/relation-model.js";
import { bindOperation, enumerate, EXPERIMENT_TARGET, qualifyRelation } from "../packages/ds-codegen/src/analytical/projection.js";
import type { CompositeInput, LayerComposite, Row } from "../packages/ds-codegen/src/analytical/projection.js";
import { lowerSelectedComposite, selectCompositeProgram, selectCompositeRealization } from "../packages/ds-codegen/src/analytical/composite-selection.js";
import type { CompositeReadbackArtifact, CompositeMetricArtifact } from "../packages/ds-codegen/src/analytical/composite-artifacts.js";

export interface CompositeWitness {
  discovery?: { complete: boolean; considered: number; eligible: number };
  inventory?: ReturnType<typeof inventoryCases>;
  name: string; status: string; reason?: string;
  metricStatus?: string; metricReason?: string;
  readback?: CompositeReadbackArtifact; metric?: CompositeMetricArtifact;
}

export type InventoryDensity = "comfortable" | "compact";
export type InventoryUpload = ComparisonUpload | HierarchyUpload | { kind: "selection"; result: InventoryCase; density?: InventoryDensity } | { kind: "refused"; reason: string };

const inventoryPath = "/__fsds/inventory";
const uploadLimit = 128 * 1024;
const uploadFields = new Set(["population", "snapshot", "order", "filter", "capability", "style"]);
const stockFields = new Set(["warehouse", "lot", "region", "quantity"]);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string" && value.length <= 128;
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const key = (value: unknown) => text(value) || finite(value);

function stockRows(value: unknown): value is Row[] {
  return Array.isArray(value) && value.length <= 500 && value.every((row: unknown) => record(row)
    && Object.keys(row).every(field => stockFields.has(field))
    && (row.warehouse === undefined || key(row.warehouse)) && (row.lot === undefined || key(row.lot))
    && (row.region === undefined || text(row.region)) && (row.quantity === undefined || finite(row.quantity)));
}

function analyzeUpload(input: unknown): InventoryUpload {
  if (record(input) && "comparison" in input) {
    if (Object.keys(input).some(k => k !== "comparison" && k !== "capability")
      || (input.capability !== undefined && input.capability !== "readback")) {
      return { kind: "refused", reason: "Expected a lot comparison with optional readback capability" };
    }
    return { kind: "comparison", result: input.capability === "readback"
      ? compareLots(input.comparison, 128, ["text"]) : compareLots(input.comparison) };
  }
  if (record(input) && Object.prototype.hasOwnProperty.call(input, "hierarchy")) {
    const selection = Object.keys(input).length === 1 && hierarchyUpload(input.hierarchy);
    return selection || { kind: "refused", reason: "Expected one bounded inventory hierarchy" };
  }
  if (!record(input) || Object.keys(input).some(field => !uploadFields.has(field))) return { kind: "refused", reason: "Unexpected inventory file field" };
  const { population, order, filter, capability, style } = input;
  let density: InventoryDensity | undefined;
  if (style !== undefined) {
    if (!record(style) || Object.keys(style).some(field => field !== "density") || (style.density !== "compact" && style.density !== "comfortable")) {
      return { kind: "refused", reason: "Style only accepts a compact or comfortable density" };
    }
    density = style.density;
  }
  if (population !== undefined && !stockRows(population)) return { kind: "refused", reason: "Expected at most 500 stock rows with warehouse, lot, region and quantity fields" };
  if (order !== undefined && order !== "ascending" && order !== "descending") return { kind: "refused", reason: "Expected ascending or descending order" };
  if (filter !== undefined && !text(filter)) return { kind: "refused", reason: "Expected a region name" };
  if (capability !== undefined && capability !== "readback" && capability !== "metric") return { kind: "refused", reason: "Expected metric or readback capability" };
  const target = capability === "readback" ? { ...tuesday.target, channels: ["position", "text"] as const } : tuesday.target;
  if ("snapshot" in input) {
    if ("population" in input || !isRegionalSnapshot(input.snapshot))
      return {kind:"refused",reason:"Expected one regional snapshot with bounded stock, locations and products"};
    const selected = resolveLookup(regionalRequest(input.snapshot));
    if (selected.kind !== "selected") return {kind:"selection",density,result:{
      name:"Regional snapshot",task:tuesday.task,status:selected.kind,reason:selected.reason,
      rows:[],metric:false,choices:[],unit:"",scale:0,
    }};
    const result = compareSnapshot({
      name:"Regional snapshot",task:tuesday.task,structure:selected.structure,relation:selected.relation,
      population:selected.rows,by:"warehouse",parent:"region",measure:"quantity",unitField:"unit",
      order:order??"descending",filter,target:{...target,channels:[...target.channels]},
    });
    return {kind:"selection",result,density};
  }
  return { kind: "selection", result: compareSnapshot({ ...tuesday, name: "Uploaded snapshot", population,
    order: order ?? "descending", filter, target: { ...target, channels: [...target.channels] } }), density };
}

const liveInventory: Connect.NextHandleFunction = async (request, response) => {
  const send = (status: number, result: InventoryUpload) => {
    response.statusCode = status;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    response.end(JSON.stringify(result));
  };
  const refuse = (status: number, reason: string) => send(status, { kind: "refused", reason });
  const protocol = "encrypted" in request.socket && request.socket.encrypted ? "https" : "http";
  if (request.headers.origin && request.headers.origin !== `${protocol}://${request.headers.host}`) return refuse(403, "Inventory files require a same-origin request");
  if (request.method !== "POST") return refuse(405, "Inventory upload requires POST");
  if (request.headers["content-type"] !== "application/json") return refuse(415, "Inventory files must contain JSON");
  if (Number(request.headers["content-length"]) > uploadLimit) return refuse(413, "Inventory files must be at most 128 KiB");
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of request) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      size += bytes.length;
      if (size > uploadLimit) return refuse(413, "Inventory files must be at most 128 KiB");
      chunks.push(bytes);
    }
  } catch {
    if (!response.destroyed) refuse(400, "Unable to read inventory file");
    return;
  }
  let input: unknown;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return refuse(400, "Inventory files must contain valid JSON");
  }
  try {
    const result = analyzeUpload(input);
    send(result.kind === "refused" ? 400 : 200, result);
  } catch {
    if (!response.destroyed) refuse(500, "Inventory analysis was unavailable");
  }
};

// Repo-owned consumer witnesses, separate from the frozen analytical corpus.
function sample(names: string[], population: Array<Array<string | number>>) {
  const [site, day, lo, hi, a, b, label] = names;
  const quantity = { transformation: "ratio", unit: { units: ["u"] } };
  const structure = RelationalStructure.parse({ relations: { observations: { grain: [site, day], fields: {
    [site]: { transformation: "nominal" }, [day]: { transformation: "interval", temporality: { kind: "interval" } },
    [lo]: quantity, [hi]: quantity, [a]: { ...quantity, bounds: { lower: lo, upper: hi } },
    [b]: { ...quantity, bounds: { lower: lo, upper: hi } }, [label]: { transformation: "nominal" },
  } } } });
  const rows = population.map(values => Object.fromEntries(names.map((field, i) => [field, values[i]])));
  return { structure, rows, task: { relation: "observations", by: site, sum: a } };
}

function request(names: string[], population: Array<Array<string | number>>): CompositeInput {
  const { structure, rows, task } = sample(names, population);
  return boundedComparison(structure, rows, task);
}

// This preview needs a zero-based length host and shared positional ranges.
// The request supplies the analytical operation. Only a retained program can host it.
function comparisonPremises(structure: RelationalStructure, rows: Record<string, number | string>[],
  task: { relation: string; by: string; sum: string }) {
  const { relation, by, sum } = task;
  const q = qualifyRelation(structure, relation, rows);
  const fields = Object.keys(q.fieldFacts).filter(field => q.fieldFacts[field].bounds);
  if (!fields.length || !q.grain.includes(by)) throw new Error("Expected bounded fields and a declared partition");
  const admitted = bindOperation(structure, { relation, field: sum, op: "sum", along: q.grain.filter(key => key !== by) });
  const candidates = enumerate({ structure, admitted, task: "magnitude-comparison", inventory: EXPERIMENT_TARGET });
  const host = candidates.retained.find(p => p.coordinate === "cartesian" && p.dimension === "position" && p.measure === "length");
  if (!host) throw new Error("Shared positional comparison has no supported length host");
  return { host, fields, q };
}

// Search the supplied reading order. The task requires the selected host,
// the requested panel axis and one metric shared across those panels.
function discovered(name: string, { structure, rows, task }: ReturnType<typeof sample>, limit = 128): CompositeWitness {
  const { host, fields, q } = comparisonPremises(structure, rows, task);
  const search = discoverComposites({
    structure, inventory: EXPERIMENT_TARGET, limit,
    readings: fields.map(field => ({ result: q, field, channels: ["position"] })),
    cell: { host, budget: ["position"], cellBaseline: host.baseline },
  });
  const matches = search.candidates.filter(({ metric, composite }) => {
    if (metric.kind !== "selected" || composite.combinator !== "embed") return false;
    const part = composite.part;
    return part.kind === "composite" && part.composite.combinator === "facet"
      && part.composite.partition === task.by && part.composite.policy.position === "shared";
  });
  const discovery = { complete: search.complete, considered: search.candidates.length, eligible: matches.length };
  if (!search.complete) return { name, discovery, status: "incomplete", reason: "Search limit reached before exhausting alternatives" };
  if (matches.length !== 1) return { name, discovery, status: "unselected", reason: "Expected one supported shared metric for this comparison" };
  const [match] = matches;
  return { ...realize(name, match.readback, match.metric), discovery };
}

// Fixed control trees remain available for deliberate mutations and negative cases.
export function boundedComparison(structure: RelationalStructure, rows: Record<string, number | string>[],
  task: { relation: string; by: string; sum: string }): CompositeInput {
  const { host, fields, q } = comparisonPremises(structure, rows, task);
  const { by } = task;
  return { structure, inventory: EXPERIMENT_TARGET, composite: { combinator: "embed", host, budget: ["position"], cellBaseline: host.baseline, part: { kind: "composite", composite: {
    combinator: "facet", partition: by, policy: { position: "shared" }, parts: [{ kind: "composite", composite: {
      combinator: "layer", sharing: { position: "shared" }, parts: fields.map(field => ({ kind: "qualified", result: q, field, channel: "position" })),
    } }],
  } } } };
}
/** Expanded consumer witnesses traverse the real qualification/selection path. */
export function expandedCompositeInputs(): Array<{ name: string; input: CompositeInput }> {
  const names = ["site", "day", "lo", "hi", "a", "b", "label"];
  const population = [[1, 1, 0, 10, 2, 8, "small"], ["1", 1, 0, 10, 3, 7, "typed"]];
  const layer = (input: CompositeInput): LayerComposite => {
    const c = input.composite;
    if (c.combinator !== "embed" || c.part.kind !== "composite" || c.part.composite.combinator !== "facet") throw new Error("witness topology");
    const p = c.part.composite.parts[0];
    if (p.kind !== "composite" || p.composite.combinator !== "layer") throw new Error("witness layer");
    return p.composite;
  };
  const different = request(names, population);
  const other = request(["site", "day", "floor", "roof", "c", "d", "label"], [[1, 1, 0, 100, 20, 8, "large"], ["1", 1, 0, 100, 30, 7, "typed large"]]);
  layer(different).parts.push(...layer(other).parts);
  const snapshots = request(names, population);
  const second = request(names, [["1", 1, 0, 10, 5, 6, "snapshot two"], [1, 1, 0, 10, 4, 6, "snapshot two"]]);
  layer(snapshots).parts.push(...layer(second).parts);
  const twoRanges = request(names, population);
  const structure = RelationalStructure.parse({ relations: { observations: { ...twoRanges.structure.relations.observations,
    fields: { ...twoRanges.structure.relations.observations.fields, ...other.structure.relations.observations.fields },
  } } });
  const q = qualifyRelation(structure, "observations", population.map(([site, day, lo, hi, a, b, label]) => ({ site, day, lo, hi, a, b, label, floor: 0, roof: 100, c: 20, d: b })));
  layer(twoRanges).parts = ["a", "b", "c", "d"].map(field => ({ kind: "qualified", result: q, field, channel: "position" }));
  const nested = request(names, population);
  nested.composite = { combinator: "facet", partition: "day", policy: { position: "shared" }, parts: [{ kind: "composite", composite: different.composite }] };
  const bare = request(names, population);
  bare.composite = layer(bare);
  const free = request(names, population);
  if (free.composite.combinator !== "embed" || free.composite.part.kind !== "composite" || free.composite.part.composite.combinator !== "facet") throw new Error("facet");
  free.composite = { ...free.composite.part.composite, policy: { position: "free" } };
  const conflict = request(names, population);
  layer(conflict).parts.push(...layer(request(names, [[1, 1, 0, 11, 4, 6, "conflict"], ["1", 1, 0, 11, 5, 6, "conflict"]])).parts);
  return [
    { name: "Two ranges", input: twoRanges }, { name: "Different endpoints", input: different },
    { name: "Distinct snapshots", input: snapshots }, { name: "Nested sharing", input: nested },
    { name: "Bare layer", input: bare }, { name: "Free scale readback", input: free },
    { name: "Conflicting endpoint readback", input: conflict },
  ];
}
function witness(name: string, input: CompositeInput, kind = "readback"): CompositeWitness {
  const selected = selectCompositeProgram(input, { kind });
  return realize(name, selected, selected.kind === "selected" ? selectCompositeRealization(selected.program, { kind: "metric" }) : selected);
}
function realize(name: string, selected: CompositeSelection, metric: CompositeSelection): CompositeWitness {
  if (selected.kind !== "selected") return { name, status: selected.kind, reason: selected.reason };
  const readback = lowerSelectedComposite(selected.program);
  if (readback.kind !== "composite-readback") throw new Error("readback format lost");
  if (metric.kind !== "selected") return { name, status: "selected", readback, metricStatus: metric.kind, metricReason: metric.reason };
  if (selected.program.carrier !== metric.program.carrier) throw new Error("consumer outputs lost common custody");
  const geometry = lowerSelectedComposite(metric.program);
  if (readback.kind !== "composite-readback" || geometry.kind !== "composite-metric") throw new Error("consumer output format lost");
  return { name, status: "selected", readback, metric: geometry, metricStatus: "selected" };
}
function sharedComparison(name: string, by: string, request: Omit<DiscoveryRequest, "cell">): CompositeWitness {
  const search = discoverComposites(request);
  const matches = search.candidates.filter(({ composite }) =>
    composite.combinator === "facet" && composite.partition === by && composite.policy.position === "shared"
    && composite.parts.length === 1 && composite.parts[0].kind === "composite"
    && composite.parts[0].composite.combinator === "layer");
  const discovery = { complete: search.complete, considered: search.candidates.length, eligible: matches.length };
  if (!search.complete) return { name, discovery, status: "incomplete", reason: "Search limit reached before exhausting alternatives" };
  if (matches.length !== 1) return { name, discovery, status: "unselected", reason: "Expected one shared group for the requested partition" };
  return { ...realize(name, matches[0].readback, matches[0].metric), discovery };
}

// A task may compare different snapshots without requesting a summary host.
// Select by the requested grouping even when only readback can be realized.
function periodExamples(): CompositeWitness[] {
  const price = { transformation: "ratio", unit: { units: ["u"] } };
  const bounded = { ...price, bounds: { lower: "low", upper: "high" } };
  const structure = RelationalStructure.parse({ relations: { candles: {
    grain: ["symbol", "period"], fields: {
      symbol: { transformation: "nominal" }, period: { transformation: "interval", temporality: { kind: "interval" } },
      open: bounded, high: price, low: price, close: bounded, volume: { transformation: "ratio" },
    },
  } } });
  const rows = [
    { symbol: "x/y", period: "q1", low: 2, high: 8, open: 3, close: 6, volume: 10 },
    { symbol: "x/y", period: "q2", low: 2, high: 8, open: 6, close: 3, volume: 10 },
    { symbol: "y", period: "q1", low: 1, high: 9, open: 5, close: 4, volume: 20 },
    { symbol: "y", period: "q2", low: 1, high: 9, open: 4, close: 5, volume: 20 },
  ];
  const first = qualifyRelation(structure, "candles", rows);
  function example(name: string, other: Row[], limit = 128) {
    return sharedComparison(name, "period", {
      structure, inventory: EXPERIMENT_TARGET, limit,
      readings: [
        { result: first, field: "open", channels: ["position"] },
        { result: qualifyRelation(structure, "candles", other), field: "close", channels: ["position"] },
      ],
    });
  }
  const rest = rows.slice(1);
  const missing: Row = { ...rows[0] };
  delete missing.high;
  return [
    example("Period comparison", [...rows].reverse()),
    example("Reassigned closes", rows.map((row, i) => ({ ...row, close: [5, 4, 5, 4][i] })).reverse()),
    example("Different upper limits", [{ ...rows[0], high: 9 }, ...rest]),
    example("Missing upper limit", [missing, ...rest]),
    example("Outside interval", [{ ...rows[0], close: 9 }, ...rest]),
    example("Different population", [{ ...rows[0], symbol: "new" }, ...rest]),
    example("Interrupted periods", rows, 1),
  ];
}

export function compositeWitnesses(): CompositeWitness[] {
  const names = ["site", "day", "lo", "hi", "a", "b", "label"];
  const rows = [[1, 1, 5, 20, 10, 12, "first"], [1, 2, 6, 21, 11, 14, "second"], ["1", 1, 4, 19, 9, 13, "third"]];
  return [
    { ...discovered("Bounded observations", sample(names, rows)), inventory: inventoryCases() },
    discovered("Renamed and reordered", sample(["zone", "epoch", "floor", "roof", "first_value", "other_value", "caption"], [...rows].reverse())),
    discovered("Incomplete comparison", sample(names, rows), 8),
    ...expandedCompositeInputs().map(({ name, input }) => witness(name, input)),
    witness("Contradicted bounds", request(names, [[1, 1, 5, 20, 99, 12, "outside"]])),
    witness("Unresolved quantity", request(names, [[1, 1, 5, 20, "unknown", 12, "missing"]])),
    witness("Unsupported format", request(names, rows), "unknown"),
    witness("Empty population", request(names, [])),
    ...periodExamples(),
  ];
}
export default function analyticalCompositePreview(): Plugin {
  const id = "virtual:fsds/analytical-composite";
  return { name: "fsds-analytical-composite", resolveId: value => value === id ? `\0${id}` : undefined,
    load: value => value === `\0${id}` ? `export default ${JSON.stringify(compositeWitnesses())};` : undefined,
    configureServer(server) { server.middlewares.use(inventoryPath, liveInventory); },
    configurePreviewServer(server) { server.middlewares.use(inventoryPath, liveInventory); },
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type !== "chunk") continue;
        for (const [module, info] of Object.entries(output.modules)) {
          if (info.renderedLength > 0 && /\/analytical\/(projection|relation-model|relation-engine|authority|composite-selection|bound-lookup)\.[jt]s$/.test(module)) {
            this.error(`Node analytical module entered the browser bundle: ${module}`);
          }
        }
      }
    },
  };
}
