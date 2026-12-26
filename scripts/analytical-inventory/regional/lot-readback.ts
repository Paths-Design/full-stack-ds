import { decodeCompositeReadback, type CompositeReadbackArtifact } from "../../../packages/ds-codegen/src/analytical/composite-artifacts.js";

type Id = string | number;
type Lot = { warehouse: Id; product: Id; quantity: number };

export function readLots(artifact: CompositeReadbackArtifact) {
  const { composition, datasets } = decodeCompositeReadback(artifact);
  if (composition.combinator !== "facet" || composition.partition !== "warehouse"
    || composition.parts.length !== 1) return;
  const group = composition.parts[0];
  if (group?.kind !== "composite" || group.composite.combinator !== "layer"
    || group.composite.parts.length !== 2 || datasets.length !== 2) return;
  const firstPart = group.composite.parts[0];
  if (firstPart?.kind !== "qualified") return;
  const channel = firstPart.channel;
  if ((channel !== "position" && channel !== "text") || composition.policy[channel] !== "shared"
    || group.composite.sharing[channel] !== "shared") return;
  const readings = [];
  for (const part of group.composite.parts) {
    if (part.kind !== "qualified" || part.channel !== channel || part.field !== "quantity") return;
    const dataset = datasets.find(d => d.id === part.dataset);
    const day = dataset?.result.observations[0]?.values.day;
    if (!dataset || day === undefined) return;
    const lots = new Map<string, Lot>();
    for (const { key, values } of dataset.result.observations) {
      const warehouse = key.find(k => k.field === "warehouse")?.value;
      const product = key.find(k => k.field === "product")?.value;
      const id = JSON.stringify([warehouse, product]);
      if (warehouse === undefined || product === undefined || lots.has(id) || values.day !== day
        || values.unit !== "items" || typeof values.quantity !== "number" || !Number.isSafeInteger(values.quantity)
        || values.quantity < 0) return;
      lots.set(id, { warehouse, product, quantity: values.quantity });
    }
    readings.push({ day, lots });
  }
  const [first, second] = readings;
  if (!first || !second || first.day === second.day || first.lots.size !== second.lots.size) return;
  const rows = [];
  for (const [id, lot] of first.lots) {
    const other = second.lots.get(id);
    if (!other) return;
    const change = other.quantity - lot.quantity;
    rows.push({ id, ...lot, next: other.quantity, change, cells: [
      JSON.stringify(lot.warehouse), JSON.stringify(lot.product), String(lot.quantity),
      String(other.quantity), (change > 0 ? "+" : "") + String(change),
    ] });
  }
  return { first: first.day, second: second.day, rows,
    headers: ["Warehouse", "Product", "Day " + JSON.stringify(first.day), "Day " + JSON.stringify(second.day), "Change"],
    caption: "Stock by warehouse and product (items)",
  };
}

/** Capability checks follow upstream standing. Missing lots remain unproven on any target. */
export function projectLots(result: import("./comparison.js").ComparisonUpload["result"], supportsText: boolean) {
  if (result.status !== "selected") return result;
  if (!supportsText) return { status: "unsupported", reason: "Lot readback requires text" } as const;
  const table = readLots(result.artifact);
  if (!table) return { status: "unproven", reason: "Invalid lot readback" } as const;
  return { status: "selected", table } as const;
}
