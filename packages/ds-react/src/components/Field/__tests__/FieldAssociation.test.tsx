import { memo } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Field } from "../Field";
import { Input } from "../../Input/Input";
import { Checkbox } from "../../Checkbox/Checkbox";
import { Switch } from "../../Switch/Switch";

/**
 * FEAT-A11Y-LABEL-ID-ASSOCIATION-01 — end-to-end field association.
 *
 * Hand-authored (not generated): pins the cross-component mechanism the
 * per-component generated tests cannot see — Field provides the generated
 * control id + describedby ids through FieldAssociationContext, and a
 * slotted Input binds them on its root element.
 */
describe("Field label ownership", () => {
  it("keeps control identity, submission and changes out of auxiliary slots", () => {
    const change = vi.fn();
    const scene = (help: React.ReactNode) => (
      <form>
        <Field name="email" id="primary" defaultValue="example" onChange={change}
          slots={{ label: "الحساب", control: <Input />, help }} />
      </form>
    );
    const { container, rerender } = render(scene("معلومات"));
    const form = container.querySelector("form")!;
    const control = form.querySelector<HTMLInputElement>(".field__control input")!;
    for (const extra of [<Checkbox key="check" defaultChecked value="checked" />, <Input key="text" id="extra" defaultValue="secondary" />]) {
      rerender(scene(extra));
      const aux = form.querySelector<HTMLInputElement>(".field__help input")!;
      expect(form.querySelectorAll('[id="primary"]')).toHaveLength(1);
      expect(form.querySelector<HTMLLabelElement>("label.field__label")!.control).toBe(control);
      expect([...new FormData(form)]).toEqual([["email", "example"]]);
      expect(aux.name).toBe("");
      expect(aux.hasAttribute("aria-describedby")).toBe(false);
      if (aux.type === "checkbox") fireEvent.click(aux);
      else fireEvent.change(aux, { target: { value: "other" } });
      expect(change).not.toHaveBeenCalled();
    }
    fireEvent.change(control, { target: { value: "current" } });
    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith("current");
    const html = renderToString(scene(<Checkbox defaultChecked value="checked" />));
    const server = new DOMParser().parseFromString(html, "text/html");
    expect(server.querySelectorAll('[id="primary"]')).toHaveLength(1);
    expect(server.querySelectorAll('input[name="email"]')).toHaveLength(1);
  });

  it("follows the real input through memo, nested layout and opaque replacements", () => {
    const MemoInput = memo(Input);
    function Wrapped({ inputId }: { inputId: string }) {
      return <div id="opaque"><Input id={inputId} /></div>;
    }
    const example = (control: React.ReactNode) =>
      <Field name="account" id="field-id" slots={{ label: "الحساب", control, help: "مساعدة" }} />;
    const { container, rerender } = render(example(<Input id="direct" />));
    const label = container.querySelector<HTMLLabelElement>("label.field__label")!;
    const check = (control: React.ReactNode, expected?: string) => {
      rerender(example(control));
      const input = container.querySelector<HTMLInputElement>("input")!;
      expect(input.id).toBeTruthy();
      if (expected) expect(input.id).toBe(expected);
      expect(container.querySelectorAll(`[id="${input.id}"]`)).toHaveLength(1);
      expect(label.control).toBe(input);
      expect(input.getAttribute("aria-describedby")).toBe(container.querySelector(".field__help")!.id);
      expect(input.name).toBe("account");
    };
    check(<MemoInput id="memo" />, "memo");
    check(<div id="wrapper"><Input /></div>, "field-id");
    check(<div id="wrapper"><Input id="nested" /></div>, "nested");
    check(<div id="field-id"><Input /></div>);
    check(<Wrapped inputId="first" />, "first");
    check(<Wrapped inputId="second" />, "second");
    check(<Checkbox id="box" />, "field-id");
    check(<Input />, "field-id");
  });

  it("renders a matching label before hydration for transparent layouts and memo", () => {
    const MemoInput = memo(Input);
    for (const control of [<MemoInput key="memo" id="explicit" />, <div key="layout" id="wrapper"><Input id="explicit" /></div>]) {
      const dom = document.createElement("div");
      dom.innerHTML = renderToString(<Field id="owner" name="account" slots={{ label: "الحساب", control }} />);
      const input = dom.querySelector("input")!;
      expect(input.id).toBe("explicit");
      expect(dom.querySelector("label")!.control).toBe(input);
    }
  });

  it.each([Checkbox, Switch])("keeps wrapper IDs separate from the nested native control", Control => {
    const example = (control: React.ReactNode) => <form>
      <Field id="field-id" name="consent" slots={{ label: "الموافقة", control, help: "اختياري" }} />
    </form>;
    const { container, rerender } = render(example(<Input id="direct" />));
    const label = container.querySelector<HTMLLabelElement>("label.field__label")!;
    expect(label.control).toBe(container.querySelector("#direct"));
    expect(label.htmlFor).toBe("direct");
    for (const id of ["box", "replacement", "field-id", undefined]) {
      rerender(example(<Control key={id ?? "plain"} id={id} />));
      const input = container.querySelector<HTMLInputElement>("input")!;
      expect(input.closest("label")!.id).toBe(id ?? "");
      if (id) expect(container.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
      if (id === "field-id") {
        expect(input.id).toBeTruthy();
        expect(input.id).not.toBe(id);
      } else {
        expect(input.id).toBe("field-id");
      }
      expect(label.control).toBe(input);
      expect(input.getAttribute("aria-describedby")).toBe(container.querySelector(".field__help")!.id);
      expect(input.checked).toBe(false);
      fireEvent.click(label);
      expect(input.checked).toBe(true);
      expect([...new FormData(input.form!).entries()]).toEqual([["consent", "on"]]);
    }
    rerender(example(<Input id={undefined} />));
    expect(label.control).toBe(container.querySelector("input"));
    expect(label.htmlFor).toBe("field-id");
    rerender(example(<Input id="direct-again" />));
    expect(label.htmlFor).toBe("direct-again");
    expect(label.control).toBe(container.querySelector("input"));
  });
});

describe("Field ↔ Input association", () => {
  it("associates the explicit id, name, default and edit handler with the native input", async () => {
    const request = vi.fn();
    const { container } = render(<form>
      <Field name="account" id="account-identity" defaultValue="قبل" onChange={request} status="invalid" slots={{
        label: "الحساب", control: <Input required invalid />, error: "الحساب مطلوب", help: "المساعدة",
      }} />
    </form>);
    const input = screen.getByRole("textbox", { name: "الحساب", description: "الحساب مطلوب" }) as HTMLInputElement;
    const form = container.querySelector("form")!;
    const data = () => Array.from(new FormData(form).entries());
    expect(input.id).toBe("account-identity");
    expect(container.querySelector("label")!.control).toBe(input);
    expect(input.required).toBe(true);
    expect(input.value).toBe("قبل");
    expect(data()).toEqual([["account", "قبل"]]);
    fireEvent.change(input, { target: { value: "بعد" } });
    expect(data()).toEqual([["account", "بعد"]]);
    form.addEventListener("reset", event => event.preventDefault(), { once: true });
    await act(async () => form.reset());
    expect(input.value).toBe("بعد");
    await act(async () => {
      form.reset();
      expect(data()).toEqual([["account", "قبل"]]);
    });
    expect(input.value).toBe("قبل");
    expect(request.mock.calls).toEqual([["بعد"]]);
  });

  it("keeps a refused change out of the control until the field owner accepts it", () => {
    const request = vi.fn();
    const example = (value: string) => <form>
      <Field name="account" value={value} onChange={request} slots={{ label: "البريد", control: <Input /> }} />
    </form>;
    const { rerender } = render(example("قبل"));
    const input = screen.getByRole("textbox", { name: "البريد" }) as HTMLInputElement;
    expect(input.value).toBe("قبل");
    fireEvent.change(input, { target: { value: "بعد" } });
    expect(input.value).toBe("قبل");
    expect(new FormData(input.form!).get("account")).toBe("قبل");
    rerender(example("بعد"));
    expect(new FormData(input.form!).get("account")).toBe("بعد");
    expect(request.mock.calls).toEqual([["بعد"]]);
  });

  it("leaves explicit child values and names intact and disambiguates identical field names", () => {
    render(<>
      <Field name="account" defaultValue="مبدئي" slots={{
        label: "الأول", control: <Input name="child" defaultValue="صريح" />,
      }} />
      <Field name="account" slots={{ label: "الثاني", control: <Input /> }} />
    </>);
    const first = screen.getByRole("textbox", { name: "الأول" }) as HTMLInputElement;
    const second = screen.getByRole("textbox", { name: "الثاني" }) as HTMLInputElement;
    expect(first.value).toBe("صريح");
    expect(first.name).toBe("child");
    expect(second.name).toBe("account");
    expect(first.id).toContain("account");
    expect(second.id).toContain("account");
    expect(first.id).not.toBe(second.id);
  });
  it("wires label[for] → slotted input id through the association context", () => {
    const { container } = render(
      <Field
        name="email"
        data-testid="field"
        slots={{
          label: "Email address",
          control: <Input data-testid="control" type="email" />,
          help: "We only email you about your account.",
        }}
      />,
    );
    const label = container.querySelector("label.field__label");
    const input = screen.getByTestId("control");
    expect(label).not.toBeNull();
    const forId = label!.getAttribute("for");
    expect(forId).toBeTruthy();
    // The label's `for` and the slotted control's `id` must be the SAME
    // generated id — the association only exists if they agree.
    expect(input.getAttribute("id")).toBe(forId);
  });

  it("delivers the help id to the control's aria-describedby while not invalid", () => {
    const { container } = render(
      <Field
        name="email"
        slots={{
          label: "Email",
          control: <Input data-testid="control" />,
          help: "Help text.",
        }}
      />,
    );
    const help = container.querySelector(".field__help");
    const input = screen.getByTestId("control");
    expect(help!.getAttribute("id")).toBeTruthy();
    expect(input.getAttribute("aria-describedby")).toBe(
      help!.getAttribute("id"),
    );
  });

  it("switches aria-describedby to the error id when status=invalid", () => {
    const { container } = render(
      <Field
        name="email"
        status="invalid"
        slots={{
          label: "Email",
          control: <Input data-testid="control" />,
          help: "Help text.",
          error: "That address is not valid.",
        }}
      />,
    );
    const error = container.querySelector(".field__error");
    const input = screen.getByTestId("control");
    expect(error!.getAttribute("id")).toBeTruthy();
    expect(input.getAttribute("aria-describedby")).toBe(
      error!.getAttribute("id"),
    );
  });

  it("renders a standalone Input without generated ids (no provider)", () => {
    render(<Input data-testid="standalone" />);
    const input = screen.getByTestId("standalone");
    expect(input.getAttribute("id")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBeNull();
  });

  it("lets an explicit consumer id override the generated one", () => {
    const { container } = render(
      <Field
        name="email"
        slots={{ label: "الحساب", control: <Input data-testid="control" id="my-id" /> }}
      />,
    );
    expect(screen.getByTestId("control").getAttribute("id")).toBe("my-id");
    expect(container.querySelector("label")!.control).toBe(screen.getByTestId("control"));
  });
});
