import { Button, Details, Stack } from "@fsds/react";
import { Hierarchy } from "./Hierarchy";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { InventoryCase } from "../../../packages/ds-codegen/src/analytical/inventory.js";
import { projectLots } from "../../../scripts/analytical-inventory/regional/lot-readback";
import { LotComparison } from "./LotComparison";
import type { InventoryDensity, InventoryUpload } from "../../../scripts/analytical-composite-preview.js";

const rowKey = (row: InventoryCase["rows"][number]) => JSON.stringify([row.region, row.key]);
const rowLabel = (row: InventoryCase["rows"][number]) => `${row.region} / ${JSON.stringify(row.key)}`;

const panel = {
  padding: "1rem",
  border: "1px solid var(--color-border, GrayText)",
  borderRadius: "0.65rem",
  minWidth: 0,
};

function InventoryRows({ result, density }: { result: InventoryCase; density: InventoryDensity }) {
  const [selectedKey, setSelectedKey] = useState(() => rowKey(result.rows[0]));
  const chart = useRef<HTMLOListElement>(null);
  const [unrealized, setUnrealized] = useState<InventoryCase>();
  useLayoutEffect(() => {
    const marks = chart.current?.querySelectorAll("[data-inventory-mark]");
    if (!marks) return;
    // CSS can clamp otherwise exact analytical extents to the browser's layout range.
    const clamped = marks.length !== result.rows.length || [...marks].some((mark, i) => {
      const width = mark.getBoundingClientRect().width;
      return !Number.isFinite(width) || Math.abs(width - result.rows[i].extent) > 0.01;
    });
    if (clamped) setUnrealized(result);
  }, [result]);
  const active = Math.max(0, result.rows.findIndex(row => rowKey(row) === selectedKey));
  return <>
    {result.metric && unrealized !== result ? <section aria-label="Inventory chart" style={panel}>
      <h3>Stock by location</h3>
      <p data-inventory-scale>{result.scale} CSS px per unit · {result.unit}</p>
      <div style={{ overflowX: "auto" }} tabIndex={0} role="region" aria-label="Inventory chart scale and bars">
        <ol ref={chart} style={{ display: "grid", gap: density === "compact" ? ".25rem" : ".65rem", minWidth: "max-content", listStyle: "none", padding: 0 }}>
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
    </section> : <p>{unrealized === result ? "The browser could not realize the carried bar widths." : "Metric output unavailable."} The selected inventory remains available below.</p>}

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

type UploadState = { kind: "example" | "ready" | "loading" } | InventoryUpload;

export function Inventory({ cases }: { cases: InventoryCase[] }) {
  const [index, setIndex] = useState(0);
  const [upload, setUpload] = useState<UploadState>({ kind: "example" });
  const [density, setDensity] = useState<InventoryDensity>("comfortable");
  const fileInput = useRef<HTMLInputElement>(null);
  const activeRequest = useRef<AbortController>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);
  const result = upload.kind === "selection" ? upload.result : upload.kind === "example" ? (cases[index] ?? cases[0]) : undefined;
  const hierarchy = upload.kind === "hierarchy" ? upload.result : undefined;
  const comparison = upload.kind === "comparison" ? projectLots(upload.result, true) : undefined;
  const lots = comparison?.status === "selected" ? comparison.table : undefined;
  const standing = comparison ? (comparison.status === "selected"
    ? "selected"
    : comparison.status + " · " + comparison.reason)
    : hierarchy ? (hierarchy.kind === "selected" ? "selected" : hierarchy.kind + " · " + hierarchy.reason)
    : result ? `${result.status}${result.reason ? ` · ${result.reason}` : ""}`
    : upload.kind === "refused" ? `refused · ${upload.reason}`
    : upload.kind === "loading" ? "Analyzing stock file" : "Ready to analyze stock file";

  async function analyzeFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    if (file.size > 128 * 1024) {
      setUpload({ kind: "refused", reason: "Inventory files must be at most 128 KiB" });
      return;
    }
    setUpload({ kind: "loading" });
    try {
      const body = await file.text();
      if (controller.signal.aborted) return;
      const response = await fetch(`${import.meta.env.BASE_URL}__fsds/inventory`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body, signal: controller.signal,
      });
      const selection: InventoryUpload = await response.json();
      if (controller.signal.aborted) return;
      if (response.ok ? selection.kind !== "selection" && selection.kind !== "hierarchy" && selection.kind !== "comparison" : selection.kind !== "refused") throw new Error("Unexpected inventory response");
      setUpload(selection);
      if (selection.kind === "selection" && selection.density) setDensity(selection.density);
    } catch {
      if (!controller.signal.aborted) setUpload({ kind: "refused", reason: "Inventory service unavailable" });
    }
  }

  return <section aria-label="Stock inventory" style={{ ...panel, padding: "clamp(1rem, 3vw, 2rem)", marginBlock: "1.5rem", display: "grid", gap: "1rem" }}>
    <div>
      <h2 style={{ marginTop: 0 }}>Stock inventory</h2>
      <Details summary="Analyze a stock file" style={{ marginBlockEnd: "1rem" }}>
        <form aria-label="Analyze inventory file" onSubmit={analyzeFile}>
          <p>For grouped stock, upload a <code>hierarchy</code> object with <code>columns</code> [parent, child, count],
            a <code>unit</code>, and <code>from</code> naming the <code>base</code> or <code>other</code> array of rows in column order.</p>
          <p>Upload a JSON object with a <code>population</code> array. Each row supplies <code>warehouse</code>, <code>lot</code>, <code>region</code>, and <code>quantity</code>.</p>
          <p>For dated stock, supply a <code>snapshot</code> instead. Include <code>day</code>,
            <code> locationField</code> (warehouse or alternate), <code>locations</code> as [id, region],
            <code> products</code> as [id, unit] and <code>stock</code> as [day, warehouse, product, quantity, optional alternate].</p>
          <p>To compare lots across two days, use <code>comparison</code> with the snapshot fields and replace <code>day</code> with <code>days</code> [first, second]. Both days must cover the same warehouse and product pairs.
            Set <code>capability</code> to <code>readback</code> alongside <code>comparison</code> to request text only.</p>
          <Stack variant="horizontal" style={{ flexWrap: "wrap", alignItems: "center", gap: ".5rem" }}>
            <label>Inventory JSON <Stack as="input" layout="native" ref={fileInput} type="file" accept="application/json,.json" required onChange={() => {
              activeRequest.current?.abort();
              setUpload({ kind: "ready" });
            }} /></label>
            <Button type="submit" size="small">Analyze file</Button>
          </Stack>
        </form>
      </Details>
      <Stack variant="horizontal" role="group" aria-label="Row spacing" style={{ flexWrap: "wrap", gap: ".4rem", marginBlockEnd: "1rem" }}>
        <Button type="button" size="small" variant={density === "comfortable" ? "primary" : "outline"} ariaPressed={density === "comfortable"} onClick={() => setDensity("comfortable")}>Comfortable rows</Button>
        <Button type="button" size="small" variant={density === "compact" ? "primary" : "outline"} ariaPressed={density === "compact"} onClick={() => setDensity("compact")}>Compact rows</Button>
      </Stack>
      <Stack variant="horizontal" role="group" aria-label="Scenario" style={{ flexWrap: "wrap", gap: ".4rem" }}>
        {cases.map((example, i) => <Button key={example.name} type="button" variant={result === example ? "primary" : "outline"}
          size="small" ariaPressed={result === example} onClick={() => {
            activeRequest.current?.abort();
            setUpload({ kind: "example" });
            setIndex(i);
          }}>{example.name}</Button>)}
      </Stack>
      <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: ".35rem 1rem", marginBlockEnd: 0 }}>
        <dt>Source</dt><dd style={{ margin: 0 }}>{upload.kind === "example" ? "Example snapshot" : "Uploaded stock file"}</dd>
        <dt>Task</dt><dd style={{ margin: 0 }}>{comparison ? "Compare stock by lot" : hierarchy ? "Grouped stock" : result?.task ?? "Pending selection"}</dd>
        <dt>{hierarchy || comparison ? "Available views" : "Lawful choices"}</dt><dd style={{ margin: 0 }}>{lots ? "Dated lot table" : hierarchy?.kind === "selected" ? "Table and path traversal" : result?.choices.join(", ") || "None"}</dd>
        <dt>Standing</dt><dd data-inventory-standing aria-live="polite" style={{ margin: 0 }}>{standing}</dd>
      </dl>
    </div>
    {lots && <LotComparison comparison={lots} />}
    {hierarchy?.kind === "selected" && <Hierarchy result={hierarchy} density={density} />}
    {result?.status === "selected" && result.rows.length > 0 && <InventoryRows key={result.name} result={result} density={density} />}
  </section>;
}
