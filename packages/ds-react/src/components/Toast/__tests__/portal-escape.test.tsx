import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Dialog } from "../../Dialog/Dialog";
import { Toast } from "../Toast";

describe("Escape ownership across portals", () => {
  it("leaves a portalled child surface's Escape to that surface", () => {
    const toastChange = vi.fn();
    const dialogChange = vi.fn();
    render(
      <Toast open duration={null} regionLabel="إشعارات" dismissLabel="أغلق الإشعار" onOpenChange={toastChange}
        slots={{ action: (
          <Dialog open ariaLabel="تفاصيل" closeLabel="أغلق النافذة" onOpenChange={dialogChange}>
            <button type="button">موافق</button>
          </Dialog>
        ) }}>
        اكتمل التحميل
      </Toast>,
    );
    const inside = screen.getByRole("button", { name: "موافق" });
    inside.focus();
    expect(document.activeElement).toBe(inside);
    expect(screen.getByRole("status").contains(inside)).toBe(false);
    fireEvent.keyDown(inside, { key: "Escape" });
    expect(toastChange).not.toHaveBeenCalled();
    expect(dialogChange.mock.calls).toEqual([[false]]);
  });

  it("handles a focused action in the item's own DOM path once", () => {
    const change = vi.fn();
    render(
      <Toast open duration={null} regionLabel="إشعارات" dismissLabel="أغلق الإشعار" onOpenChange={change}
        slots={{ action: <button type="button">تراجع</button> }}>
        اكتمل التحميل
      </Toast>,
    );
    const action = screen.getByRole("button", { name: "تراجع" });
    action.focus();
    expect(screen.getByRole("status").contains(action)).toBe(true);
    expect(fireEvent.keyDown(action, { key: "Escape" })).toBe(false);
    expect(change.mock.calls).toEqual([[false]]);
  });
});
