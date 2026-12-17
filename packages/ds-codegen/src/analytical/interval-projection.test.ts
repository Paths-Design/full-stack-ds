import { expect, it } from "vitest";
import { projectionSupport } from "./projection.js";

it("limits distribution to the interval result and reports its common claims", () => {
  expect(projectionSupport("interval", "distribution")).toEqual({
    supported: true, resultKind: "interval", task: "distribution",
    requires: ["interval-extent", "declared-closure", "frequency-recoverable"],
  });
  for (const kind of ["graph", "relation"] as const) {
    expect(projectionSupport(kind, "distribution")).toMatchObject({
      supported:false, obligation:"invariant:distribution-on-" + kind,
    });
  }
  expect(projectionSupport("interval", "topology").supported).toBe(false);
});
