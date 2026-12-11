import { compareSnapshot, type ComparisonRequest } from "../../packages/ds-codegen/src/analytical/inventory.js";
import { RelationalStructure } from "../../packages/ds-codegen/src/analytical/relation-model.js";

const structure = RelationalStructure.parse({ relations: { stock: {
  grain: ["warehouse", "lot"],
  fields: {
    warehouse: { transformation: "nominal" }, lot: { transformation: "nominal" },
    region: { transformation: "nominal" },
    quantity: { transformation: "ratio", unit: { units: ["items"] }, additivity: { kind: "additive" } },
  },
} } });
function snapshot(west: number, south: number, east: number) {
  return [
    { warehouse: "Seattle", region: "West", lot: "a", quantity: west },
    { warehouse: "Seattle", region: "West", lot: "b", quantity: 40 },
    { warehouse: "Portland", region: "West", lot: "a", quantity: south },
    { warehouse: "Boston", region: "East", lot: "a", quantity: east },
  ];
}
export const tuesday: ComparisonRequest = {
  name: "Tuesday", structure, relation: "stock", measure: "quantity", by: "warehouse", parent: "region",
  population: snapshot(80, 90, 70), task: "magnitude-comparison", order: "descending",
  target: { id: "comparison", channels: ["position", "text", "area"], spaces: ["cartesian"] },
};

export function inventoryCases() {
  const requests: ComparisonRequest[] = [
    { ...tuesday, name: "Monday", population: snapshot(60, 80, 60) },
    tuesday,
    { ...tuesday, name: "Ascending", order: "ascending" },
    { ...tuesday, name: "West", filter: "West" },
    { ...tuesday, name: "Readback", target: { ...tuesday.target, channels: ["position", "text"] } },
    { ...tuesday, name: "Invalid", population: [...tuesday.population!, tuesday.population![0]] },
    { ...tuesday, name: "Missing", population: undefined },
    { ...tuesday, name: "Empty", population: [] },
    { ...tuesday, name: "Typed", order: "ascending", population: [
      { warehouse: 1, region: "West", lot: "a", quantity: 2 },
      { warehouse: "1", region: "West", lot: "a", quantity: 3 },
    ] },
    { ...tuesday, name: "Unsupported", target: { ...tuesday.target, channels: [] } },
  ];
  return requests.map(compareSnapshot);
}
