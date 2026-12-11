import { Button, Stack } from "@full-stack-ds/react";
import { useState } from "react";
import type { InventoryCase } from "../../../packages/ds-codegen/src/analytical/inventory.js";

const rowKey = (row: InventoryCase["rows"][number]) => JSON.stringify([row.region, row.key]);
const rowLabel = (row: InventoryCase["rows"][number]) => `${row.region} / ${JSON.stringify(row.key)}`;

const panel = {
  padding: "1rem",
  border: "1px solid var(--color-border, GrayText)",
  borderRadius: "0.65rem",
  minWidth: 0,
};

function InventoryRows({ result }: { result: InventoryCase }) {
  const [selectedKey, setSelectedKey] = useState(() => rowKey(result.rows[0]));
  const active = Math.max(0, result.rows.findIndex(row => rowKey(row) === selectedKey));
  return <>
    {result.metric ? <section aria-label="Inventory chart" style={panel}>
      <h3>Stock by location</h3>
      <p data-inventory-scale>{result.scale} CSS px per unit · {result.unit}</p>
      <div style={{ overflowX: "auto" }} tabIndex={0} role="region" aria-label="Inventory chart scale and bars">
        <ol style={{ display: "grid", gap: ".65rem", minWidth: "max-content", listStyle: "none", padding: 0 }}>
          {result.rows.map(row => <li key={rowKey(row)} style={{ display: "grid", gridTemplateColumns: "9rem auto", alignItems: "center", gap: ".75rem" }}>
            <span data-inventory-mark-label>{rowLabel(row)}</span>
            <Stack as="span" variant="horizontal" style={{ borderInlineStart: "1px solid currentColor", alignItems: "center", gap: ".45rem", fontVariantNumeric: "tabular-nums" }}>
              <span
                role="img"
                aria-label={row.text}
                data-inventory-mark
                style={{ flex: "0 0 auto", width: row.extent, height: "1rem", background: "var(--color-action-primary-background, #3b6ed0)" }}
              />
              <span aria-hidden="true" data-inventory-mark-value>{row.value}</span>
            </Stack>
          </li>)}
        </ol>
      </div>
    </section> : <p>Metric output unavailable. The selected inventory remains available below.</p>}

    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 17rem), 1fr))", gap: "1rem" }}>
      <section aria-label="Inventory readback" style={panel}>
        <h3>Stock records</h3>
        <table aria-label="Stock records" style={{ width: "100%", textAlign: "start", borderSpacing: ".45rem .25rem", fontVariantNumeric: "tabular-nums" }}>
          <thead><tr><th scope="col">Region</th><th scope="col">Location key</th><th scope="col">Stock ({result.unit})</th></tr></thead>
          <tbody>{result.rows.map(row => <tr key={rowKey(row)}>
            <td>{row.region}</td><td><code>{JSON.stringify(row.key)}</code></td><td>{row.value}</td>
          </tr>)}</tbody>
        </table>
      </section>
      <section aria-label="Inventory text" style={panel}>
        <h3>Stock readout</h3>
        <ol>{result.rows.map(row => <li key={rowKey(row)}>{row.text}</li>)}</ol>
      </section>
    </div>

    <section aria-label="Inventory navigation" style={panel}>
      <h3>Explore locations</h3>
      <p>Use the arrow keys to move between locations.</p>
      <Stack variant="horizontal" role="toolbar" aria-label="Inventory locations" style={{ flexWrap: "wrap", gap: ".5rem" }} onKeyDown={event => {
        let next: number;
        switch (event.key) {
          case "ArrowRight": next = (active + 1) % result.rows.length; break;
          case "ArrowLeft": next = (active + result.rows.length - 1) % result.rows.length; break;
          case "Home": next = 0; break;
          case "End": next = result.rows.length - 1; break;
          default: return;
        }
        event.preventDefault();
        event.currentTarget.querySelectorAll("button")[next]?.focus();
      }}>
        {result.rows.map((row, index) => <Button size="small" variant={active === index ? "primary" : "outline"}
          type="button"
          key={rowKey(row)}
          tabIndex={index === active ? 0 : -1}
          aria-current={index === active ? "true" : undefined}
          onFocus={() => setSelectedKey(rowKey(row))}
          style={{ padding: ".35rem .65rem", borderRadius: ".35rem", fontWeight: index === active ? 700 : 400 }}
        >{rowLabel(row)}</Button>)}
      </Stack>
      <p role="status">{result.rows[active]?.text}</p>
    </section>
  </>;
}

export function Inventory({ cases }: { cases: InventoryCase[] }) {
  const [index, setIndex] = useState(0);
  const result = cases[index] ?? cases[0];
  if (!result) return null;

  return <section aria-label="Stock inventory" style={{ ...panel, padding: "clamp(1rem, 3vw, 2rem)", marginBlock: "1.5rem", display: "grid", gap: "1rem" }}>
    <div>
      <h2 style={{ marginTop: 0 }}>Stock inventory</h2>
      <Stack variant="horizontal" role="group" aria-label="Scenario" style={{ flexWrap: "wrap", gap: ".4rem" }}>
        {cases.map((example, i) => <Button key={example.name} type="button" variant={index === i ? "primary" : "outline"}
          size="small" ariaPressed={result === example} onClick={() => setIndex(i)}>{example.name}</Button>)}
      </Stack>
      <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: ".35rem 1rem", marginBlockEnd: 0 }}>
        <dt>Task</dt><dd style={{ margin: 0 }}>{result.task}</dd>
        <dt>Lawful choices</dt><dd style={{ margin: 0 }}>{result.choices.join(", ") || "None"}</dd>
        <dt>Standing</dt><dd data-inventory-standing aria-live="polite" style={{ margin: 0 }}>{result.status}{result.reason && ` · ${result.reason}`}</dd>
      </dl>
    </div>
    {result.status === "selected" && result.rows.length > 0 && <InventoryRows key={result.name} result={result} />}
  </section>;
}
