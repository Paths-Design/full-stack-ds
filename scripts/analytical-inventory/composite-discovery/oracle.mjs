// Finite comparison domain. No engine imports. The order of requested readings
// is fixed. A panel can contain contiguous groups, each overlaid or atomic.
// A cell can hold the entire comparison. Its host has separate standing.
// Test notation: L = one scale, / = separate readings, @ = panel coordinate,
// + = shared, - = free, [] = available cell. P/L are position and length.
export const source = {
  relation: "samples", keys: ["site", "day"], measures: ["start", "finish"],
  rows: [
    { site: 1, day: 1, low: 5, high: 20, start: 10, finish: 12, third: 14 },
    { site: 1, day: 2, low: 6, high: 21, start: 11, finish: 14, third: 13 },
    { site: "1", day: 1, low: 4, high: 19, start: 9, finish: 11, third: 12 },
  ],
};
export const holdout = {
  relation: "chamber", keys: ["rack", "cycle"], measures: ["inlet", "core", "outlet"],
  rows: [
    { rack: "k", cycle: 8, floor: 2, ceiling: 9, inlet: 3, core: 4, outlet: 8 },
    { rack: "j", cycle: 8, floor: 1, ceiling: 7, inlet: 2, core: 6, outlet: 4 },
    { rack: "j", cycle: 9, floor: 3, ceiling: 8, inlet: 4, core: 7, outlet: 6 },
  ],
};
const pair = ["L01", "0/1@0+", "0/1@0-", "0/1@1+", "0/1@1-",
  "L01@0+", "L01@0-", "L01@1+", "L01@1-"];
const triple = ["L012", ...["0/1/2", "L01/2", "0/L12", "L012"].flatMap(g =>
  ["@0+", "@0-", "@1+", "@1-"].map(suffix => g + suffix))];
const mixed = ["L01", ...["0/1", "L01"].flatMap(g =>
  ["@0++", "@0+-", "@0-+", "@0--", "@1++", "@1+-", "@1-+", "@1--"].map(suffix => g + suffix))];
export const cases = {
  paired: { PP: pair }, permuted: { PP: pair }, extra: { PP: pair },
  choice: { PP: pair, PL: mixed }, noLength: { PP: pair, PL: mixed },
  missing: { PP: pair }, incompatible: { PP: pair }, wrongKey: { PP: pair },
  absent: { PP: pair }, invalid: { PP: pair }, empty: { PP: pair },
  shifted: { PP: pair }, depleted: { PP: pair },
  hosted: { PP: [...pair, ...pair.map(x => "[" + x + "]")] },
  noBudget: { PP: [...pair, ...pair.map(x => "[" + x + "]")] },
  holdout: { PPP: triple },
};
export function predict(name, channels, shape) {
  const freeDirect = ["0/1@0-", "0/1@1-"].includes(shape);
  if (name === "noLength" && channels === "PL") return ["unsupported", "unsupported"];
  if (name === "depleted") return ["unsupported", "unsupported"];
  if (["wrongKey", "invalid"].includes(name) || (name === "noBudget" && shape.startsWith("["))) return ["refused", "refused"];
  if (name === "absent") return ["unproven", "unproven"];
  if (name === "missing" && !freeDirect) return ["unproven", "unproven"];
  if (name === "incompatible" && !freeDirect) return ["refused", "refused"];
  if (name === "empty") return ["nothing-to-realize", "nothing-to-realize"];
  // A common metric requires all readings to share one identified range
  // and position scale. Distinct endpoint values still permit readback.
  const metric = ["L01", "L01@0+", "L01@1+", "[L01]", "[L01@0+]", "[L01@1+]",
    "L012", "L012@0+", "L012@1+"].includes(shape) && channels !== "PL";
  return ["selected", metric ? (name === "shifted" ? "unproven" : "selected") : "unsupported"];
}
export const interrupted = { limit: 2, complete: false, visited: 2 };
export const panels = [[1, 2], ["1", 1]];
