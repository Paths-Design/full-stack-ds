import { decodeCompositeReadback, type CompositeReadbackArtifact } from "../../../packages/ds-codegen/src/analytical/composite-artifacts.js";

type Id = string | number;
type Lot = { warehouse: Id; product: Id; quantity: number };

export function readLots(artifact: CompositeReadbackArtifact) {
  const { composition, datasets } = decodeCompositeReadback(artifact);
  if (composition.combinator !== "facet" || composition.partition !== "warehouse"
    || composition.policy.position !== "shared" || composition.parts.length !== 1) return;
  const group = composition.parts[0];
  if (group?.kind !== "composite" || group.composite.combinator !== "layer"
    || group.composite.parts.length !== 2 || datasets.length !== 2) return;
  const readings = [];
  for (const part of group.composite.parts) {
    if (part.kind !== "qualified" || part.field !== "quantity") return;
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
    rows.push({ id, ...lot, next: other.quantity });
  }
  return { first: first.day, second: second.day, rows };
}

export function LotComparison({ comparison }: { comparison: NonNullable<ReturnType<typeof readLots>> }) {
  // Whitespace is data inside quoted identifiers, including the date headers.
  const cell = { whiteSpace: "pre", padding: ".5rem .75rem", textAlign: "right" } as const;
  return <div style={{ overflowX: "auto" }}>
    <table style={{ width: "100%", fontVariantNumeric: "tabular-nums" }}>
      <caption>Stock by warehouse and product (items)</caption>
      <thead><tr>{["Warehouse", "Product", "Day " + JSON.stringify(comparison.first),
        "Day " + JSON.stringify(comparison.second), "Change"].map(label =>
        <th scope="col" key={label} style={cell}>{label}</th>)}</tr></thead>
      <tbody>{comparison.rows.map(row => <tr key={row.id}>
        <th scope="row" style={cell}>{JSON.stringify(row.warehouse)}</th>
        <td style={cell}>{JSON.stringify(row.product)}</td>
        <td style={cell}>{row.quantity}</td><td style={cell}>{row.next}</td>
        <td style={cell}>{row.next > row.quantity ? "+" : ""}{row.next - row.quantity}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
