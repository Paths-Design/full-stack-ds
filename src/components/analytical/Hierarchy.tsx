import { Button, Stack } from "@fsds/react";
import { useState } from "react";
import type { HierarchyUpload } from "../../../scripts/analytical-inventory/hierarchy/upload.js";
import type { InventoryDensity } from "../../../scripts/analytical-composite-preview.js";

type Selected = Extract<HierarchyUpload["result"], { kind: "selected" }>;

export function Hierarchy({ result, density }: { result: Selected; density: InventoryDensity }) {
  const { table, walk } = result;
  const [active, setActive] = useState(0);
  const labels = walk.stops.map(([path, value]) => JSON.stringify(path) + " · " + value + " " + walk.unit);
  return <section aria-label="Hierarchy results" data-hierarchy="" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
    <h3>Stock by {table.levels[0]} and {table.levels[1]}</h3>
    <p>Source population <code>{result.source}</code>. Each subtotal repeats for its group.</p>
    <div style={{ overflowX: "auto" }}>
      <table aria-label="Stock by path" style={{ width: "100%", textAlign: "start", fontVariantNumeric: "tabular-nums",
        borderSpacing: density === "compact" ? ".5rem .15rem" : ".5rem .6rem" }}>
        <thead><tr>
          {table.levels.map(level => <th key={level} scope="col">{level}</th>)}
          <th scope="col">{table.field} ({table.unit})</th>
          <th scope="col">{table.levels[0]} subtotal ({table.unit})</th>
        </tr></thead>
        <tbody>{table.rows.map(([parent, child, value, total]) => <tr key={JSON.stringify([parent, child])}>
          <td><code>{JSON.stringify(parent)}</code></td><td><code>{JSON.stringify(child)}</code></td>
          <td>{value}</td><td>{total}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <h3>Group and leaf quantities</h3>
    <ol aria-label="Stock readback" style={{ whiteSpace: "pre-wrap" }}>
      {labels.map((label, i) => <li key={JSON.stringify(walk.stops[i][0])}
        style={{ marginInlineStart: walk.stops[i][0].length > 1 ? "1rem" : 0 }}>{label}</li>)}
    </ol>
    <h3>Explore paths</h3>
    <p>Tab through each group and its children. Quotes distinguish text keys from numbers.</p>
    <Stack variant="horizontal" style={{ flexWrap: "wrap", gap: ".5rem" }}>
      {labels.map((label, i) => <Button key={JSON.stringify(walk.stops[i][0])}
          type="button" size="small" variant={active === i ? "primary" : "outline"}
          onFocus={() => setActive(i)} onClick={() => setActive(i)}
          style={{ whiteSpace: "pre-wrap", height: "auto", maxWidth: "100%" }}>{label}</Button>)}
    </Stack>
    <p role="status">{labels[active]}</p>
  </section>;
}
