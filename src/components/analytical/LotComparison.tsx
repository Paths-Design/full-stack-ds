import type { readLots } from "../../../scripts/analytical-inventory/regional/lot-readback";

export function LotComparison({ comparison }: { comparison: NonNullable<ReturnType<typeof readLots>> }) {
  // Whitespace is data inside quoted identifiers, including the date headers.
  const cell = { whiteSpace: "pre", padding: ".5rem .75rem", textAlign: "right" } as const;
  return <div style={{ overflowX: "auto" }}>
    <table style={{ width: "100%", fontVariantNumeric: "tabular-nums" }}>
      <caption>{comparison.caption}</caption>
      <thead><tr>{comparison.headers.map(label =>
        <th scope="col" key={label} style={cell}>{label}</th>)}</tr></thead>
      <tbody>{comparison.rows.map(row => <tr key={row.id}>
        <th scope="row" style={cell}>{row.cells[0]}</th>
        {row.cells.slice(1).map((value, i) => <td key={comparison.headers[i + 1]} style={cell}>{value}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}
