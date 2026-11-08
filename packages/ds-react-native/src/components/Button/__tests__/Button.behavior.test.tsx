// Hand-written behavioral companion to the generated Button scaffold.
import { describe, expect, it, vi } from "vitest";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { StyleSheet } from "react-native";
import { Button } from "../Button";
import { FsdsThemeProvider } from "../../../tokens";

function mountButton(props: Record<string, unknown> = {}) {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = TestRenderer.create(<Button testID="subject" {...props} />);
  });
  return renderer!;
}

const host = (r: ReactTestRenderer) =>
  r.root.findAllByProps({ testID: "subject" }).at(-1)!;

describe("Button — behavioral surfaces", () => {
  it("keeps action semantics when pressed and expanded values are omitted", () => {
    const subject = host(mountButton());
    expect(subject.props.accessibilityRole).toBe("button");
    expect(subject.props.accessibilityState).not.toHaveProperty("checked");
    expect(subject.props.accessibilityState).not.toHaveProperty("expanded");
    expect(subject.props.accessibilityState).not.toHaveProperty("selected");
  });

  it("reflects disabled, expanded, checked, and busy states", () => {
    const subject = host(
      mountButton({ disabled: true, ariaExpanded: true, ariaPressed: true, loading: true }),
    );
    expect(subject.props.accessibilityState).toMatchObject({
      disabled: true,
      expanded: true,
      checked: true,
      busy: true,
    });
  });

  it.each([false, true])("keeps explicit pressed=%s as checked toggle semantics", pressed => {
    const subject = host(mountButton({ ariaPressed: pressed }));
    expect(subject.props.accessibilityRole).toBe("togglebutton");
    expect(subject.props.accessibilityState).toMatchObject({ checked: pressed });
    expect(subject.props.accessibilityState).not.toHaveProperty("selected");
    expect(subject.props.accessibilityState).not.toHaveProperty("expanded");
  });

  it("omits optional state keys from the emitted props after a consumer update", () => {
    const renderer = mountButton({ ariaPressed: true, ariaExpanded: true });
    act(() => { renderer.update(<Button testID="subject" />); });
    const subject = host(renderer);
    expect(subject.props.accessibilityRole).toBe("button");
    // This aliased-host unit test establishes JS props. Android's retention of
    // its separate expanded tag requires a native accessibility observation.
    expect(subject.props.accessibilityState).not.toHaveProperty("checked");
    expect(subject.props.accessibilityState).not.toHaveProperty("expanded");
    expect(subject.props.accessibilityState).not.toHaveProperty("selected");
    act(() => { renderer.unmount(); });
  });

  it("fires onClick through the press handler", () => {
    const onClick = vi.fn();
    const renderer = mountButton({ onClick });
    const subject = host(renderer);
    act(() => {
      subject.props.onPress();
    });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("layers size and variant style entries", () => {
    const plain = host(mountButton());
    const full = host(mountButton({ size: "large", variant: "destructive" }));
    expect(full.props.style).not.toEqual(plain.props.style);
  });

  it("paints nested label text from the active theme and size variant", () => {
    let renderer: ReactTestRenderer | undefined;
    act(() => {
      renderer = TestRenderer.create(
        <FsdsThemeProvider value={{ tokens: { "button.color.foreground.default": "#123456" } }}>
          <Button size="large">Save</Button>
        </FsdsThemeProvider>,
      );
    });
    const label = renderer!.root.findAllByType("Text" as never).find((node) => node.children.includes("Save"));
    expect(label).toBeDefined();
    const paint = Object.assign({}, ...(label!.props.style as Record<string, unknown>[]).filter(Boolean));
    expect(paint).toMatchObject({ color: "#123456", fontSize: 18, fontWeight: "500" });
  });

  it("paints disabled label text from its token and restores the enabled variant on rerender", () => {
    let renderer: ReactTestRenderer | undefined;
    const render = (disabled: boolean) => (
      <FsdsThemeProvider value={{ tokens: {
        "button.color.foreground.default": "#123456",
        "button.color.foreground.disabled": "#654321",
      } }}>
        <Button disabled={disabled} variant="primary">Save</Button>
      </FsdsThemeProvider>
    );
    act(() => { renderer = TestRenderer.create(render(true)); });
    const paint = () => {
      const labels = renderer!.root.findAllByType("Text" as never).filter(node => node.children.includes("Save"));
      expect(labels).toHaveLength(1);
      return StyleSheet.flatten(labels[0]!.props.style);
    };
    expect(paint().color).toBe("#654321");
    act(() => { renderer!.update(render(false)); });
    expect(paint().color).toBe("#123456");
    act(() => { renderer!.unmount(); });
  });
});
