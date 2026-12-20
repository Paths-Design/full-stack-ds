// Hand-written behavioral companion to the generated OTP scaffold.
import { describe, expect, it } from "vitest";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { OTP } from "../OTP";

function mountOtp(props: Record<string, unknown> = {}) {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = TestRenderer.create(<OTP label="رمز" fieldLabel="رقم" testID="subject" {...props} />);
  });
  return renderer!;
}

const host = (r: ReactTestRenderer) =>
  r.root.findAllByProps({ testID: "subject" }).at(-1)!;

describe("OTP — behavioral surfaces", () => {
  it("renders the default inputs", () => {
    const renderer = mountOtp();
    expect(host(renderer).props.testID).toBe("subject");
  });

  it("accepts length, value, and mode props", () => {
    const renderer = mountOtp({ length: 6, value: "123456", mode: "alphanumeric" });
    expect(host(renderer).props.testID).toBe("subject");
  });
});

const cells = (renderer: ReactTestRenderer) =>
  renderer.root.findAll(node => String(node.type) === "TextInput");
const displayed = (renderer: ReactTestRenderer) =>
  cells(renderer).map(cell => cell.props.value);
const input = (renderer: ReactTestRenderer, index: number, value: string) =>
  act(() => { cells(renderer)[index].props.onChangeText(value); });

describe("segmented channel projection", () => {
  it("projects default state, preserves interior holes and trims trailing holes", () => {
    const events: string[] = [];
    const renderer = mountOtp({ defaultValue: "123", length: 4, onChange: (value: string) => events.push(value) });
    expect(displayed(renderer)).toEqual(["1","2","3",""]);
    input(renderer, 1, "");
    expect(displayed(renderer)).toEqual(["1","","3",""]);
    input(renderer, 2, "");
    expect(displayed(renderer)).toEqual(["1","","",""]);
    input(renderer, 3, "4");
    expect(displayed(renderer)).toEqual(["1","","","4"]);
    expect(events).toEqual(["1 3", "1", "1  4"]);
  });

  it("keeps the accepted value when a controlled request is refused", () => {
    const events: string[] = [];
    const renderer = mountOtp({ value: "12", length: 3, onChange: (value: string) => events.push(value) });
    input(renderer, 2, "3");
    expect(events).toEqual(["123"]);
    expect(displayed(renderer)).toEqual(["1","2",""]);
    act(() => renderer.update(<OTP label="Code" fieldLabel="Digit" length={3} value="890" />));
    expect(displayed(renderer)).toEqual(["8","9","0"]);
  });

  it.each(["disabled", "readOnly"])("rejects edits while %s", flag => {
    const events: string[] = [];
    const renderer = mountOtp({ [flag]: true, defaultValue: "12", length: 3,
      onChange: (value: string) => events.push(value),
      onComplete: (value: string) => events.push(value) });
    expect(cells(renderer)[2].props.editable).toBe(false);
    input(renderer, 2, "3");
    expect(events).toEqual([]);
    expect(displayed(renderer)).toEqual(["1","2",""]);
  });
});

describe("segmented focus requests", () => {
  function focusProbe(value?: string) {
    const focused: number[] = [];
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <OTP label="Verification" fieldLabel="Digit" value={value} length={3} />,
        {
          createNodeMock(element) {
            if (String(element.type) !== "TextInput") return null;
            // Resolve the current host instance by its ref rather than mount
            // order. Callback refs can be reattached on every render.
            const ref = (element.props as { ref: unknown }).ref;
            return { focus: () => {
              focused.push(cells(renderer).findIndex(cell => cell.props.ref === ref));
            } };
          },
        },
      );
    });
    return { renderer, focused };
  }

  it("advances on accepted entry and returns on deletion without wrapping", () => {
    const { renderer, focused } = focusProbe();
    input(renderer, 0, "1");
    input(renderer, 1, "2");
    input(renderer, 1, "");
    expect(focused).toEqual([1, 2, 0]);
    for (const [index, key] of [[0, "ArrowLeft"], [2, "ArrowRight"], [1, "Backspace"], [0, "ArrowRight"]] as const) {
      act(() => { cells(renderer)[index].props.onKeyPress({ nativeEvent: { key } }); });
    }
    expect(focused).toEqual([1, 2, 0, 0, 1]);
  });

  it("does not move focus for a refused request or a later unrelated prop update", () => {
    const { renderer, focused } = focusProbe("");
    input(renderer, 0, "1");
    act(() => renderer.update(<OTP label="Verification" fieldLabel="Digit" value="1" length={3} />));
    expect(focused).toEqual([]);
    expect(displayed(renderer)).toEqual(["1", "", ""]);
  });
});
