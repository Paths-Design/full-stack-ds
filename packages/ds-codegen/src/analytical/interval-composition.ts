import { isIssuedInterval, type deriveIntervals, type IntervalResult } from "./interval-view.js";
import { enumerateIntervals, intervalIdentity, realizeInterval, type IntervalOutput } from "./interval-projection.js";
import type { ScalePolicy, TargetInventory } from "./projection.js";

type Operand = ReturnType<typeof deriveIntervals>;
type Scale = { x: number; y: number };
type Decision = {
  atom: string;
  policy: ScalePolicy[];
  claims: string[];
  accepted: boolean;
};
type Search = {
  operands: Operand["kind"][];
  status: "enumerated" | "unsupported" | "refused" | "unproven" | "empty";
  unmet?: "exact-total-change";
  reason?: string;
  decisions: Decision[];
};

// The bindings come from a strict, fixed-order schema. Pair identity includes
// primitive type. Row order and the measured values do not identify a cohort.
function comparisonFacts(result: IntervalResult) {
  const {source, entities, parts, roster} = result.binds;
  return {
    bindings: JSON.stringify([{...source, at: undefined}, entities, parts, roster]),
    unit: result.unit,
    closure: result.closure,
    endpoints: JSON.stringify(result.bins.map(b => [b.lower,b.upper])),
    membership: JSON.stringify(result.groups.map(g => JSON.stringify([g.key,g.parent])).sort()),
    contributions: JSON.stringify(result.contributions),
  };
}

function* policies(n: number): Generator<ScalePolicy[]> {
  if (!n) { yield []; return; }
  for (const head of ["shared","free"] as const)
    for (const tail of policies(n-1)) yield [head,...tail];
}

/** Repeat a common atomic identity across a declared sequence of distinct
 * snapshots. The order is supplied; nominal snapshot keys imply no timeline.
 * A free policy makes no comparison promise, even at coincident scale values.
 */
export function discoverIntervalFacets(
  parts: readonly Operand[], target: TargetInventory, task: string,
): Search {
  const operands = parts.map(p => p.kind === "qualified" && !isIssuedInterval(p) ? "refused" as const : p.kind);
  const stop = (status: Search["status"], reason: string): Search => ({status, reason, operands, decisions:[]});
  if (!["compare","inspect","total-change"].includes(task)) return stop("unsupported","Unknown comparison task");
  if (operands.includes("refused")) return stop("refused","Invalid or unissued operand");
  const panels = parts.filter((p): p is IntervalResult => p.kind === "qualified");
  const ids = new Set(panels.map(p => p.binds.source.at));
  if (ids.size !== panels.length) return stop("refused","Duplicate snapshot");
  if (panels.length) {
    const first = comparisonFacts(panels[0]);
    for (const panel of panels.slice(1)) {
      const next = comparisonFacts(panel);
      for (const k of Object.keys(first) as (keyof typeof first)[]) {
        if (first[k] !== next[k]) return stop("refused","Different " + k);
      }
    }
  }
  if (parts.length < 2 || operands.includes("unproven")) return stop("unproven","Need complete evidence for at least two snapshots");
  if (!panels.length) return stop("empty","Explicitly empty populations");
  if (panels.length !== parts.length) return stop("refused","Empty and populated cohorts differ");

  const atoms = panels.map(p => new Map(enumerateIntervals(p,target).decisions
    .filter(d => d.accepted).map(d => [intervalIdentity(d),d])));
  const decisions: Decision[] = [];
  for (const [atom, view] of atoms[0]) {
    if (!atoms.every(set => set.has(atom))) continue;
    const channels = [view.domain,view.dependent].filter(c => c !== "text");
    for (const policy of policies(channels.length)) {
      const claims = ["snapshot-identity","same-cohort","aligned-intervals"];
      if (view.claims.includes("exact-count")) claims.push("exact-frequency-comparison");
      if (policy[channels.indexOf("position")] === "shared") claims.push("shared-domain");
      if (policy[channels.indexOf("length")] === "shared") claims.push("shared-magnitude");
      if (claims.includes("shared-domain") && claims.includes("shared-magnitude") &&
          view.claims.includes("frequency-recoverable")) claims.push("metric-frequency-comparison");
      const accepted = task === "inspect" || (task === "compare" &&
        (claims.includes("exact-frequency-comparison") || claims.includes("metric-frequency-comparison")));
      decisions.push({atom, policy, claims, accepted});
    }
  }
  // This universe presents frequencies. It contains no program that
  // explicitly computes a difference of the underlying sums.
  return task === "total-change"
    ? {status:"enumerated",operands,decisions,unmet:"exact-total-change"}
    : {status:"enumerated",operands,decisions};
}

// Recovery from the bins alone, assuming only the admitted nonnegative
// integral measurement domain. An occupied interval with two possible
// integers permits distinct totals unless even the minimum exhausts the
// exact-integer budget. Empty intervals cannot create this ambiguity.
function ambiguousSum(panel: IntervalResult): boolean {
  let minimum = 0;
  let variable = false;
  for (const bin of panel.bins) {
    if (!bin.count) continue;
    const left = panel.closure === "left-closed";
    const least = Math.max(0, left ? Math.ceil(bin.lower) : Math.floor(bin.lower) + 1);
    minimum += bin.count * least;
    if (left ? least + 1 < bin.upper : least + 1 <= bin.upper) variable = true;
  }
  return variable && minimum < Number.MAX_SAFE_INTEGER;
}

type Output = {kind:"unavailable";reason:string} | {
  kind:"facet";
  partition:string;
  claims:string[];
  loss: "exact-total-change"[];
  panels:{at: string | number; output: Exclude<IntervalOutput,{kind:"unavailable"}>}[];
};

export function realizeIntervalFacet(
  parts: readonly Operand[], target: TargetInventory, task: string, atom: string,
  policy: readonly ScalePolicy[], scales: readonly Scale[],
): Output {
  const none = (reason: string): Output => ({kind:"unavailable",reason});
  const search = discoverIntervalFacets(parts,target,task);
  const selected = search.decisions.find(d => d.accepted && d.atom === atom &&
    d.policy.length === policy.length && d.policy.every((value,i) => value === policy[i]));
  if (!selected) return none(search.reason ?? search.unmet ?? "Selection not admitted");
  const panels: Extract<Output,{kind:"facet"}>["panels"] = [];
  let partition = "";
  if (selected.policy.length && scales.length !== parts.length) return none("Missing scales");
  const axes = ["x","y"] as const;
  for (const [i,part] of parts.entries()) {
    if (part.kind !== "qualified") return none("Invalid operand");
    partition = part.binds.source.snapshot;
    const scale = selected.policy.length ? scales[i] : {x:1,y:1};
    if (!scale) return none("Missing scale");
    if (selected.policy.some((p,j) => p === "shared" && scale[axes[j]] !== scales[0][axes[j]]))
      return none("Inconsistent shared scale");
    const output = realizeInterval(part,target,atom,scale,["metric","readback"]);
    if (output.kind === "unavailable") return output;
    panels.push({at:part.binds.source.at,output});
  }
  const ambiguous = parts.some(part => part.kind === "qualified" && ambiguousSum(part));
  return {kind:"facet",partition,claims:selected.claims,panels,loss:ambiguous ? ["exact-total-change"] : []};
}
