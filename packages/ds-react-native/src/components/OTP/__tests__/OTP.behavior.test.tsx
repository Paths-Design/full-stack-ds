// Hand-written behavioral companion to the generated OTP scaffold.
import { describe, expect, it, vi } from "vitest";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import type { TextInputProps } from "react-native";

type NativeFieldProps = Record<string, unknown> & { focusRequest: number };
const nativeField = vi.hoisted(() => ({ focus: (_: NativeFieldProps) => {} }));

// The iOS field takes focus when its request number changes, as FsdsIOSInput.m does.
vi.mock("react-native", async importOriginal => {
  const { createElement, useLayoutEffect, useRef } = await import("react");
  return {
    ...await importOriginal<typeof import("react-native")>(),
    requireNativeComponent: (name: string) => function NativeField(props: NativeFieldProps) {
      const handled = useRef(0);
      useLayoutEffect(() => {
        if (handled.current === props.focusRequest) return;
        handled.current = props.focusRequest;
        nativeField.focus(props);
      });
      return createElement(name, props);
    },
  };
});

import { SettledTextInput } from "../../../primitives/settled-text-input";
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

const nativeFields = (renderer: ReactTestRenderer) =>
  renderer.root.findAll(node => String(node.type) === "FsdsIOSInput");
let edits = 0;
// Values and events cross the native field. The remaining props are the
// generated component's request to the shared input.
function cells(renderer: ReactTestRenderer) {
  const requested = renderer.root.findAllByType(SettledTextInput);
  return nativeFields(renderer).map(({ props }, index) => ({
    props: {
      ...(requested[index]!.props as TextInputProps),
      value: props.owner.text,
      editable: props.editable,
      onFocus: props.onFieldFocus,
      onBlur: props.onFieldBlur,
      onKeyPress: props.onFieldKey,
      onChangeText: (text: string) =>
        props.onSettledText({ nativeEvent: { text, eventCount: ++edits } }),
    },
  }));
}
const displayed = (renderer: ReactTestRenderer) =>
  cells(renderer).map(cell => cell.props.value);
const input = (renderer: ReactTestRenderer, index: number, value: string) =>
  act(() => { cells(renderer)[index].props.onChangeText(value); });

describe("rapid key events across native focus handoff", () => {
  function key(renderer: ReactTestRenderer, index: number, character: string, nativeText: string) {
    const field = cells(renderer)[index];
    field.props.onKeyPress({ nativeEvent: { key: character } });
    field.props.onChangeText(nativeText);
  }

  it.each([false, true])("keeps the fourth key during a focus handoff (intermediate render %s)", separate => {
    const trace: string[] = [];
    const r = mountOtp({ onChange: (v: string) => trace.push(v), onComplete: (v: string) => trace.push("complete " + v) });
    act(() => { cells(r)[0].props.onFocus(); });
    act(() => { key(r, 0, "1", "1"); key(r, 0, "2", "12"); key(r, 0, "3", "123"); });
    // Fabric has reconciled cell 0 to "1", but focus 3 has not arrived.
    if (separate) act(() => key(r, 0, "4", "14"));
    act(() => {
      if (!separate) key(r, 0, "4", "14");
      cells(r)[0].props.onBlur();
      cells(r)[3].props.onFocus();
      key(r, 3, "5", "5");
      key(r, 3, "6", "56");
    });
    expect(trace).toEqual(["1", "12", "123", "1234", "12345", "123456", "complete 123456"]);
    expect(displayed(r)).toEqual(Array.from("123456"));
  });

  it.each(["14", "1423", "1234"])("keeps ordered iOS keys across one native change %s while a controlled focus move is pending", nativeText => {
    const trace: string[] = [];
    const onChange = (v: string) => trace.push(v);
    const onComplete = (v: string) => trace.push("complete " + v);
    const r = mountOtp({ value: "", onChange, onComplete });
    const confirm = (value: string) => r.update(
      <OTP label="Verification" fieldLabel="Digit" value={value} onChange={onChange} onComplete={onComplete} />);
    act(() => { cells(r)[0].props.onFocus(); });
    act(() => { key(r, 0, "1", "1"); confirm("1"); });
    act(() => {
      for (const digit of "234") cells(r)[0].props.onKeyPress({ nativeEvent: { key: digit } });
      cells(r)[0].props.onChangeText(nativeText);
      cells(r)[0].props.onBlur();
      cells(r)[1].props.onFocus();
      key(r, 1, "5", "5");
      key(r, 1, "6", "56");
    });
    expect(trace).toEqual(["1", "12", "123", "1234", "12345", "123456"]);
    expect(displayed(r)).toEqual(["1", "", "", "", "", ""]);
    act(() => confirm("123456"));
    expect(trace).toEqual(["1", "12", "123", "1234", "12345", "123456", "complete 123456"]);
    expect(displayed(r)).toEqual(Array.from("123456"));
  });

  it("keeps multi-character paste atomic and discards keys on a focus change", () => {
    const requests: string[] = [];
    const r = mountOtp({ onChange: (v: string) => requests.push(v) });
    act(() => {
      cells(r)[0].props.onFocus();
      for (const digit of "12") cells(r)[0].props.onKeyPress({ nativeEvent: { key: digit } });
      cells(r)[0].props.onBlur();
      cells(r)[1].props.onFocus();
      cells(r)[1].props.onChangeText("345");
    });
    expect(requests).toEqual([" 345"]);
    expect(displayed(r)).toEqual(["", "3", "4", "5", "", ""]);
  });

  it("does not carry a refused key, a paste, or an explicit focus change into the next edit", () => {
    const requests: string[] = [];
    const r = mountOtp({ value: "", onChange: (v: string) => requests.push(v) });
    act(() => { cells(r)[0].props.onFocus(); });
    act(() => key(r, 0, "1", "1"));
    act(() => key(r, 0, "2", "2"));
    expect(requests).toEqual(["1", "2"]);
    const u = mountOtp();
    act(() => { cells(u)[0].props.onFocus(); });
    act(() => key(u, 0, "1", "1"));
    input(u, 0, "45");
    expect(displayed(u).join("")).toBe("45");
    act(() => { cells(u)[4].props.onFocus(); });
    act(() => key(u, 4, "7", "7"));
    expect(displayed(u)).toEqual(["4", "5", "", "", "7", ""]);
  });
});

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
    const renderer = mountOtp({ disabled: false, readOnly: false, [flag]: true, defaultValue: "12", length: 3,
      onChange: (value: string) => events.push(value),
      onComplete: (value: string) => events.push(value) });
    expect(cells(renderer)[2].props.editable).toBe(false);
    // RN TextInput gives readOnly precedence over editable when supplied.
    const { editable, readOnly } = cells(renderer)[2].props;
    expect(readOnly === undefined ? editable : !readOnly).toBe(false);
    // Android BaseViewManager also writes isEnabled when disabled is supplied.
    expect(cells(renderer)[2].props.accessibilityState?.disabled)
      .toBe(flag === "disabled" ? true : undefined);
    input(renderer, 2, "3");
    expect(events).toEqual([]);
    expect(displayed(renderer)).toEqual(["1","2",""]);
  });
});

describe("segmented focus requests", () => {
  function focusProbe(value?: string, onChange?: (next: string) => void, length = 3) {
    const focused: number[] = [];
    let renderer!: ReactTestRenderer;
    nativeField.focus = props => {
      focused.push(nativeFields(renderer).findIndex(field => field.props.onSettledText === props.onSettledText));
    };
    act(() => {
      renderer = TestRenderer.create(
        <OTP label="Verification" fieldLabel="Digit" value={value} onChange={onChange} length={length} />,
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

  it("advances on delayed confirmation of a key sent to the still focused field", () => {
    const trace: string[] = [];
    const onChange = (v: string) => trace.push(v);
    const { renderer, focused } = focusProbe("", onChange, 6);
    const update = (value: string) => renderer.update(
      <OTP label="Verification" fieldLabel="Digit" value={value} onChange={onChange} length={6} />);
    act(() => { cells(renderer)[0].props.onFocus(); });
    act(() => {
      for (const text of ["1", "12", "123"]) {
        cells(renderer)[0].props.onKeyPress({ nativeEvent: { key: text.slice(-1) } });
        cells(renderer)[0].props.onChangeText(text);
      }
      update("123");
    });
    expect(focused).toEqual([3]);
    act(() => {
      cells(renderer)[0].props.onKeyPress({ nativeEvent: { key: "4" } });
      cells(renderer)[0].props.onChangeText("14");
    });
    expect(trace).toEqual(["1", "12", "123", "1234"]);
    expect(focused).toEqual([3]);
    act(() => update("1234"));
    expect(focused).toEqual([3, 4]);
  });

  it.each(["accept", "blur", "refocus", "mode", "length", "reset"])("delayed first edit respects %s", reason => {
    const requested: string[] = [];
    const onChange = (next: string) => requested.push(next);
    const { renderer, focused } = focusProbe("", onChange);
    const update = (value: string, length = 3, mode: "numeric" | "alphanumeric" = "numeric") =>
      act(() => renderer.update(<OTP label="Verification" fieldLabel="Digit" value={value}
        onChange={onChange} length={length} mode={mode} />));
    act(() => { cells(renderer)[0].props.onFocus?.(); });
    input(renderer, 0, "1");
    update("");
    expect(requested).toEqual(["1"]);
    expect(focused).toEqual([]);
    if (reason === "refocus") act(() => { cells(renderer)[2].props.onFocus(); });
    if (reason === "blur") act(() => { cells(renderer)[0].props.onBlur?.(); });
    if (reason === "mode") update("", 3, "alphanumeric");
    if (reason === "length") update("", 4);
    if (reason === "reset") update("2");
    update("1");
    update("1");
    expect(focused).toEqual(reason === "accept" ? [1] : []);
    expect(displayed(renderer)).toEqual(["1", "", ""]);
    expect(requested).toEqual(["1"]);
  });

  it("does not move focus for a refused request or a later unrelated prop update", () => {
    const { renderer, focused } = focusProbe("");
    act(() => { cells(renderer)[0].props.onFocus(); });
    input(renderer, 0, "1");
    act(() => renderer.update(<OTP label="Verification" fieldLabel="Digit" value="1" length={3} />));
    expect(focused).toEqual([]);
    expect(displayed(renderer)).toEqual(["1", "", ""]);
  });
});

describe("segmented input policy", () => {
  function transcript(props: Record<string, unknown> = {}) {
    const events: string[] = [];
    const renderer = mountOtp({ ...props,
      onChange: (next: string) => events.push("change " + next),
      onComplete: (next: string) => events.push("complete " + next),
    });
    return { renderer, events };
  }

  it("preserves complete-code insertion and reports only accepted changes in order", () => {
    const { renderer, events } = transcript();
    const fields = cells(renderer);
    expect(fields[0].props.autoComplete).toBe("one-time-code");
    expect(fields[1].props.autoComplete).toBe("off");
    expect(fields[0].props.inputMode).toBe("numeric");
    input(renderer, 0, "123456");
    expect(displayed(renderer)).toEqual(["1", "2", "3", "4", "5", "6"]);
    input(renderer, 0, "123456");
    expect(events).toEqual(["change 123456", "complete 123456"]);
    input(renderer, 2, "");
    expect(displayed(renderer)).toEqual(["1", "2", "", "4", "5", "6"]);
    expect(events.slice(2)).toEqual(["change 12 456"]);
    input(renderer, 2, "0");
    expect(events.slice(3)).toEqual(["change 120456", "complete 120456"]);
  });

  it("rejects invalid or overflowing inserts atomically and supports localized digits", () => {
    const { renderer, events } = transcript({ length: 3 });
    input(renderer, 0, "1a3");
    input(renderer, 1, "123");
    input(renderer, 0, "𝟘");
    expect(events).toEqual([]);
    input(renderer, 0, "٠١٢");
    expect(events).toEqual(["change ٠١٢", "complete ٠١٢"]);
    expect(displayed(renderer)).toEqual(["٠", "١", "٢"]);
  });

  it("accepts letters only in alphanumeric mode and preserves the suffix", () => {
    const { renderer, events } = transcript({ length: 4, defaultValue: "0  9", mode: "alphanumeric" });
    expect(cells(renderer)[1].props.inputMode).toBe("text");
    input(renderer, 1, "!!");
    input(renderer, 1, "Aß");
    expect(events).toEqual(["change 0Aß9", "complete 0Aß9"]);
  });

  it("cannot attribute a controlled prop update to an edit without a change handler", () => {
    const events: string[] = [];
    const onComplete = (next: string) => events.push(next);
    const renderer = mountOtp({ value: "12345", onComplete });
    input(renderer, 5, "6");
    act(() => renderer.update(<OTP label="Code" fieldLabel="Digit" value="123456" onComplete={onComplete} />));
    expect(displayed(renderer)).toEqual(Array.from("123456"));
    expect(events).toEqual([]);
  });

  it("does not complete a refused edit after an intervening controlled reset", () => {
    const { renderer, events } = transcript({ value: "12345" });
    input(renderer, 5, "6");
    expect(displayed(renderer)).toEqual(["1", "2", "3", "4", "5", ""]);
    expect(events).toEqual(["change 123456"]);
    act(() => renderer.update(<OTP label="Code" fieldLabel="Digit" value=""
      onComplete={value => events.push("reset " + value)} />));
    act(() => renderer.update(<OTP label="Code" fieldLabel="Digit" value="123456"
      onComplete={value => events.push("late " + value)} />));
    expect(events).toEqual(["change 123456"]);
  });

  it("observes delayed acceptance once using the current owner callback", () => {
    const { renderer, events } = transcript({ value: "12345" });
    input(renderer, 5, "6");
    for (const value of ["12345", "123456", "123456"]) {
      act(() => renderer.update(<OTP label="Code" fieldLabel="Digit" value={value}
        onComplete={code => events.push("accepted " + code)} />));
    }
    expect(events).toEqual(["change 123456", "accepted 123456"]);
  });

  it.each(["mode", "length", "request"])("cancels a pending completion on changed %s", reason => {
    const { renderer, events } = transcript({ value: "12345" });
    input(renderer, 5, "6");
    const complete = (code: string) => events.push("unexpected " + code);
    if (reason === "request") input(renderer, 5, "7");
    else act(() => renderer.update(<OTP label="Code" fieldLabel="Digit" value="12345"
      length={reason === "length" ? 7 : 6} mode={reason === "mode" ? "alphanumeric" : "numeric"}
      onComplete={complete} />));
    act(() => renderer.update(<OTP label="Code" fieldLabel="Digit" value="123456" onComplete={complete} />));
    expect(events).toEqual(reason === "request" ? ["change 123456", "change 123457"] : ["change 123456"]);
  });
});
