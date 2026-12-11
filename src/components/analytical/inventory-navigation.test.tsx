import { expect, it } from "vitest";
import { fireEvent, render, within } from "@testing-library/react";
import { inventoryCases } from "../../../scripts/analytical-inventory/cases.js";
import { Inventory } from "./Inventory";

it("keeps a reachable location when the same named snapshot loses the active key", () => {
  const [monday] = inventoryCases();
  const view = render(<Inventory cases={[monday]} />);
  const toolbar = () => within(view.getByRole("toolbar")).getAllByRole("button");
  fireEvent.focus(toolbar()[2]);
  expect(toolbar()[2].tabIndex).toBe(0);
  view.rerender(<Inventory cases={[{ ...monday, rows: [...monday.rows].reverse() }]} />);
  expect(toolbar().map(button => button.tabIndex)).toEqual([0, -1, -1]);
  expect(view.getByRole("status").textContent).toBe("East / Boston: 60 items");
  view.rerender(<Inventory cases={[{ ...monday, rows: monday.rows.slice(0, 1) }]} />);
  expect(toolbar().map(button => button.tabIndex)).toEqual([0]);
  expect(view.getByRole("status").textContent).toBe("West / Seattle: 100 items");
});
