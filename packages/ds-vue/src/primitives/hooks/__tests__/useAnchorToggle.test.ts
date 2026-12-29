// VUE-FIRST-RENDER-CONTROLLABLE-DEFAULT-01: characterize whether
// `useAnchorToggle` preserves `defaultOpen` on first render.

import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAnchorToggle, type UseAnchorToggleOptions, type UseAnchorToggleResult } from "../useAnchorToggle";

let wrapper: VueWrapper | undefined;
function unmountToggle() {
  wrapper?.unmount();
  wrapper = undefined;
}
afterEach(unmountToggle);

function mountToggle(options: UseAnchorToggleOptions) {
  let toggle: UseAnchorToggleResult | undefined;
  wrapper = mount({
    setup() {
      toggle = useAnchorToggle(options);
      return () => null;
    },
  });
  if (!toggle) throw new Error("Anchor toggle did not mount");
  return toggle;
}

it("detaches both document listeners when an open anchor unmounts", () => {
  const onOpenChange = vi.fn();
  mountToggle({ open: () => true, onOpenChange });
  const dismiss = () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  };
  dismiss();
  expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  unmountToggle();
  dismiss();
  expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
});

describe("useAnchorToggle — uncontrolled defaultOpen propagation", () => {
  it("reports open=true on first read when defaultOpen=true", () => {
    const { open } = mountToggle({ defaultOpen: true });
    expect(open.value).toBe(true);
  });

  it("reports open=false on first read when defaultOpen=false", () => {
    const { open } = mountToggle({ defaultOpen: false });
    expect(open.value).toBe(false);
  });

  it("reports open=false on first read when defaultOpen is omitted (defaults to false)", () => {
    const { open } = mountToggle({});
    expect(open.value).toBe(false);
  });

  it("reports open=true when open getter returns true (controlled)", () => {
    const { open } = mountToggle({ open: () => true, defaultOpen: false });
    expect(open.value).toBe(true);
  });

  it("falls back to defaultOpen=true when open getter returns undefined", () => {
    const { open } = mountToggle({
      open: () => undefined,
      defaultOpen: true,
    });
    expect(open.value).toBe(true);
  });
});
