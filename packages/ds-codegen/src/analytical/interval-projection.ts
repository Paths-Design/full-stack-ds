/** Projection of an already qualified interval result. The input is internal:
 * uploaded data must first enter through deriveIntervals. Selection takes an
 * identity, never a caller-provided carrier, geometry or claim certificate. */
import { CAPACITY, projectionSupport, type Claim, type TargetInventory, type Task } from "./projection.js";
import { isIssuedInterval, type deriveIntervals, type IntervalResult } from "./interval-view.js";

type Analysis = ReturnType<typeof deriveIntervals>;
type Choice = {
  space: "cartesian" | "tabular";
  domain: "position" | "text";
  dependent: "length" | "text";
  quantity: "density" | "count" | "count+density";
  baseline: "zero" | "truncated" | "none";
};
type Decision = Choice & { accepted: boolean; claims: Claim[]; faults: string[] };

export function intervalIdentity(c: Choice): string {
  return [c.space, c.domain, c.dependent, c.quantity, c.baseline].join("|");
}

function* universe(): Generator<Choice> {
  for (const space of ["cartesian", "tabular"] as const)
    for (const domain of ["position", "text"] as const)
      for (const dependent of ["length", "text"] as const)
        for (const quantity of ["density", "count", "count+density"] as const)
          for (const baseline of ["zero", "truncated", "none"] as const)
            yield { space, domain, dependent, quantity, baseline };
}

function decide(c: Choice, equalWidths: boolean, target: TargetInventory, required: readonly Claim[]): Decision {
  const faults: string[] = [];
  const claims: Claim[] = [];
  if (!target.spaces.includes(c.space)) faults.push("missing space");
  for (const channel of new Set([c.domain, c.dependent])) {
    if (!target.channels.includes(channel)) faults.push("missing " + channel);
    if (!CAPACITY[channel].spaces.includes(c.space)) faults.push("unhosted " + channel);
  }
  if (!CAPACITY[c.domain].carries.includes("interval")) faults.push("cannot carry endpoints");
  if (!CAPACITY[c.dependent].carries.includes("ratio")) faults.push("cannot carry frequency");

  // The bounded basis contains independent axes or complete textual rows.
  // A single value encoded over varying widths must be normalized by width.
  if (c.domain === "position" && c.dependent === "length") {
    claims.push("interval-extent", "declared-closure");
    if (c.baseline !== "zero") faults.push("length requires zero");
    if (c.quantity === "count+density") faults.push("one length cannot carry two quantities");
    if (c.quantity === "count" && !equalWidths) faults.push("unequal intervals require density");
    if (c.baseline === "zero" && (c.quantity === "density" || (equalWidths && c.quantity === "count"))) {
      claims.push("frequency-recoverable", "area-proportional-to-frequency",
        c.quantity === "density" ? "density-comparable" : "count-comparable");
    }
  } else if (c.domain === "text" && c.dependent === "text") {
    if (c.space !== "tabular") faults.push("readback requires rows");
    if (c.baseline !== "none") faults.push("readback has no baseline");
    if (c.quantity !== "count+density") faults.push("incomplete readback");
    else claims.push("interval-extent", "declared-closure", "frequency-recoverable",
      "typed-membership", "exact-count", "density-recoverable");
  } else faults.push("no shared extent or complete row");
  for (const need of required) if (!claims.includes(need)) faults.push("missing claim " + need);
  return { ...c, claims, faults, accepted: faults.length === 0 };
}

export function enumerateIntervals(analysis: Analysis, target: TargetInventory, task: Task = "distribution") {
  const support = projectionSupport("interval", task);
  const decisions: Decision[] = [];
  if (!support.supported) return { status: "unsupported" as const, support, decisions };
  if (analysis.kind !== "qualified") return { status: analysis.kind, reason: analysis.reason, support, decisions };
  if (!isIssuedInterval(analysis)) return { status: "refused" as const, reason: "unissued interval result", support, decisions };
  const first = analysis.bins[0];
  const width = first.upper - first.lower;
  const equalWidths = analysis.bins.every(b => b.upper - b.lower === width);
  for (const choice of universe()) decisions.push(decide(choice, equalWidths, target, support.requires));
  return { status: "enumerated" as const, support, decisions };
}

export type IntervalOutput =
  | { kind: "readback"; columns: string[]; rows: string[][] }
  | { kind: "metric"; label: string; domainUnit: string; scaleX: number; scaleY: number; origin: number;
      bars: { left: number; width: number; height: number; interval: string; lower: number; upper: number; value: number }[] }
  | { kind: "unavailable"; reason: string };

function intervalLabel(bin: IntervalResult["bins"][number], result: IntervalResult) {
  const left = result.closure === "left-closed";
  return (left ? "[" : "(") + bin.lower + ", " + bin.upper + (left ? ")" : "]") + " " + result.unit;
}

/** Re-enumerate over this population to reject stale or forged selections. */
export function realizeInterval(
  analysis: Analysis, target: TargetInventory, identity: string,
  scales: { x: number; y: number }, available: readonly ("metric" | "readback")[],
): IntervalOutput {
  const none = (reason: string): IntervalOutput => ({ kind:"unavailable", reason });
  if (analysis.kind !== "qualified") return none(analysis.reason);
  const choice = enumerateIntervals(analysis, target).decisions.find(d => d.accepted && intervalIdentity(d) === identity);
  if (!choice) return none("selection not admitted");
  const { numerator, denominator } = analysis.densityUnit;
  const densityUnit = numerator + " / " + denominator;
  if (choice.dependent === "text") {
    if (!available.includes("readback")) return none("readback unavailable");
    return { kind:"readback", columns:["Interval", "Count (" + numerator + ")", "Density", "Members"],
      rows:analysis.bins.map(bin => [
        intervalLabel(bin, analysis), String(bin.count), bin.density + " " + densityUnit, JSON.stringify(bin.members),
      ]) };
  }
  if (!available.includes("metric")) return none("metric unavailable");
  const { x, y } = scales;
  if (![x,y].every(v => v > 0 && Number.isFinite(v))) return none("invalid scale");
  const origin = analysis.bins[0].lower;
  const bars = analysis.bins.map(bin => ({
    lower:bin.lower, upper:bin.upper, value:choice.quantity === "density" ? bin.density : bin.count,
    left:(bin.lower - origin)*x, width:(bin.upper - bin.lower)*x,
    height:(choice.quantity === "density" ? bin.density : bin.count)*y, interval:intervalLabel(bin, analysis),
  }));
  if (bars.some((b,i) => !Number.isFinite(b.left + b.width) || b.left + b.width <= b.left ||
      !Number.isFinite(b.height) || (analysis.bins[i].count > 0 && b.height <= 0))) return none("unrepresentable extent");
  return { kind:"metric", domainUnit:denominator, scaleX:x, scaleY:y, origin, bars, label:choice.quantity === "density" ? densityUnit : numerator };
}
