import { selectCompositeProgram, selectCompositeRealization } from "./composite-selection.js";
import type { CompositeSelection } from "./composite-selection.js";
import type { Channel, Composite, CompositeInput, CompositePart, EmbedComposite, LayerComposite, QualifiedPart, ScalePolicy } from "./projection.js";

/**
 * The comparison fixes the order of its readings. A partition into consecutive
 * groups assigns one shared space to each group. A panel can repeat these
 * groups on any carried grain coordinate. A supplied cell can host the entire
 * comparison. This domain excludes rearrangement and recursive panel axes.
 */
export interface DiscoveryRequest extends Omit<CompositeInput, "composite"> {
  readings: readonly (Pick<QualifiedPart, "result" | "field"> & { channels: readonly Channel[] })[];
  cell?: Pick<EmbedComposite, "host" | "budget" | "cellBaseline">;
  limit: number;
}

export interface DiscoveryCandidate {
  composite: Composite;
  readback: CompositeSelection;
  metric: CompositeSelection;
}

// Advance a mixed-radix counter without materializing an exponential product.
function* combinations<T>(domains: readonly (readonly T[])[]): Generator<T[]> {
  if (domains.some(d => d.length === 0)) return;
  const indices = domains.map(() => 0);
  for (;;) {
    yield domains.map((domain, i) => domain[indices[i]!]!);
    let i = domains.length - 1;
    while (i >= 0 && indices[i] === domains[i]!.length - 1) {
      indices[i] = 0;
      i--;
    }
    if (i < 0) return;
    indices[i] = indices[i]! + 1;
  }
}

function overlay(parts: QualifiedPart[]): LayerComposite {
  const sharing: LayerComposite["sharing"] = {};
  const seen = new Set<Channel>();
  for (const { channel } of parts) {
    if (seen.has(channel)) sharing[channel] = "shared";
    seen.add(channel);
  }
  return { combinator: "layer", parts, sharing };
}

function* arrangements(readings: DiscoveryRequest["readings"]): Generator<Composite> {
  const axes = new Set(readings.flatMap(r => r.result.grain));
  for (const assignment of combinations(readings.map(r => [...new Set(r.channels)].sort()))) {
    const leaves: QualifiedPart[] = readings.map(({ field, result }, i) =>
      ({ kind: "qualified", field, result, channel: assignment[i]! }));
    yield overlay(leaves);
    if (axes.size === 0) continue;
    const channels = [...new Set(assignment)];
    const policies = channels.map((): ScalePolicy[] => ["shared", "free"]);
    for (const cuts of combinations(leaves.slice(1).map(() => [false, true]))) {
      const parts: CompositePart[] = [];
      let start = 0;
      for (let i = 0; i < leaves.length; i++) {
        if (i !== leaves.length - 1 && !cuts[i]) continue;
        parts.push(start === i ? leaves[i]! : { kind: "composite", composite: overlay(leaves.slice(start, i + 1)) });
        start = i + 1;
      }
      for (const partition of axes) for (const values of combinations(policies)) {
        const policy = Object.fromEntries(channels.map((ch, i) => [ch, values[i]]));
        yield { combinator: "facet", partition, parts, policy };
      }
    }
  }
}

function* proposals({ readings, cell }: DiscoveryRequest): Generator<Composite> {
  for (const composite of arrangements(readings)) {
    yield composite;
    if (cell) yield {
      combinator: "embed", host: cell.host, budget: cell.budget, cellBaseline: cell.cellBaseline,
      part: { kind: "composite", composite },
    };
  }
}

/** A complete search includes all dispositions, even when no output was selected. */
export function discoverComposites(request: DiscoveryRequest): { complete: boolean; candidates: DiscoveryCandidate[] } {
  if (!Number.isSafeInteger(request.limit) || request.limit < 0) throw new RangeError("invalid discovery limit");
  if (request.readings.length < 2) throw new RangeError("comparison requires at least two readings");
  const { structure, inventory, evidence } = request;
  const candidates: DiscoveryCandidate[] = [];
  for (const tree of proposals(request)) {
    if (candidates.length === request.limit) return { complete: false, candidates };
    const composite = structuredClone(tree);
    const readback = selectCompositeProgram({ structure, inventory, evidence, composite }, { kind: "readback" });
    // A rejected common carrier blocks either realization. A metric has
    // additional premises, so retain independent readback when those fail.
    const metric = readback.kind === "selected" ? selectCompositeRealization(readback.program, { kind: "metric" }) : readback;
    candidates.push({ composite, readback, metric });
  }
  return { complete: true, candidates };
}
