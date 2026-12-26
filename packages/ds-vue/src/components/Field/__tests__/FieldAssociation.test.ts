import { describe, expect, it, vi } from "vitest";
import { renderToString } from "vue/server-renderer";
import { h, nextTick, ref, type Component } from "vue";
import { mount } from "@vue/test-utils";
import Field from "../Field.vue";
import Input from "../../Input/Input.vue";
import Checkbox from "../../Checkbox/Checkbox.vue";
import Switch from "../../Switch/Switch.vue";

/**
 * FEAT-A11Y-LABEL-ID-ASSOCIATION-01 — end-to-end field association (Vue).
 *
 * Hand-authored (not generated): pins the cross-component mechanism — Field
 * provides the generated control id + describedby ids via provide/inject,
 * and a slotted Input binds them on its root element.
 */
describe("Field ↔ Input association", () => {
  it.each([
    { type: Input, caller: "different", expected: "different" },
    { type: Input, caller: undefined, expected: "account" },
    { type: Checkbox, caller: "account", expected: null },
    { type: Switch, caller: "account", expected: null },
  ])("renders a single association before mounting with caller ID $caller", async ({ type, caller, expected }) => {
    const control = vi.fn(() => h(type as Component, { id: caller }));
    const markup = await renderToString(h(Field as Component, { name: "email", id: "account" }, {
      label: () => "الحساب",
      control,
      help: () => h(Checkbox as Component, { defaultChecked: true, value: "extra" }),
    }));
    const dom = new DOMParser().parseFromString(markup, "text/html");
    const primary = dom.querySelector<HTMLInputElement>(".field__control input")!;
    expect(control).toHaveBeenCalledTimes(1);
    expect(dom.querySelectorAll('input[name="email"]')).toHaveLength(1);
    expect(dom.querySelector<HTMLLabelElement>("label.field__label")!.control).toBe(primary);
    expect(primary.id).toBeTruthy();
    if (expected) expect(primary.id).toBe(expected);
    else {
      expect(dom.querySelector(".field__control > label")?.id).toBe("account");
      expect(primary.id).not.toBe("account");
    }
    expect(dom.querySelectorAll('[id="account"]').length).toBeLessThanOrEqual(1);
  });

  it("retains a single projected subtree through wrapper and parent rerenders", async () => {
    const scene = ref(0);
    const control = vi.fn((id: string) => h("div", { id: "layout" }, [
      h(Input as Component, { id, "data-caller": id }),
    ]));
    const wrapper = mount({
      setup: () => () => {
        const id = "entry-" + scene.value;
        return h(Field as Component, { name: "email", id: "account" }, {
          label: () => "الحساب", control: () => control(id),
        });
      },
    }, { attachTo: document.body });
    try {
      const entry = wrapper.get("input").element;
      expect(control).toHaveBeenCalledTimes(1);
      for (const index of [0, 1, 2]) {
        scene.value = index;
        await nextTick();
        expect(wrapper.get("input").element).toBe(entry);
        expect(entry.id).toBe("entry-" + index);
        expect(entry.dataset.caller).toBe(entry.id);
        expect(wrapper.get("label").element.control).toBe(entry);
      }
    } finally {
      wrapper.unmount();
    }
  });

  it("reserves the Field name and label for the control slot", async () => {
    const extra = ref("plain");
    const wrapper = mount(Field as Component, {
      attachTo: document.body,
      props: { name: "email", id: "primary", defaultValue: "example" },
      slots: {
        label: "الحساب",
        control: () => h(Input as Component),
        help: () => extra.value === "text"
          ? h(Input as Component, { id: "extra", defaultValue: "secondary" })
          : extra.value === "checkbox"
            ? h(Checkbox as Component, { defaultChecked: true, value: "checked" })
            : "معلومات",
      },
    });
    try {
      const primary = wrapper.get<HTMLInputElement>(".field__control input").element;
      for (const kind of ["checkbox", "text", "plain"]) {
        extra.value = kind;
        await nextTick();
        expect(wrapper.get<HTMLLabelElement>("label.field__label").element.control).toBe(primary);
        expect(wrapper.findAll('[id="primary"]')).toHaveLength(1);
        expect(wrapper.findAll('input[name="email"]')).toHaveLength(1);
        expect(primary.value).toBe("example");
        if (kind !== "plain") {
          const aux = wrapper.get<HTMLInputElement>(".field__help input").element;
          expect(aux.name).toBe("");
          expect(aux.hasAttribute("aria-describedby")).toBe(false);
        }
      }
    } finally {
      wrapper.unmount();
    }
  });

  it.each([["checkbox", Checkbox], ["switch", Switch]] as const)(
    "keeps the native %s as the label target when wrapper and field IDs coincide",
    async (_, Type) => {
      const id = ref<string | undefined>("consent");
      const nested = ref(false);
      const wrapper = mount(Field as Component, {
        attachTo: document.body,
        props: { name: "consent", id: "consent" },
        slots: {
          label: "الموافقة", help: "التفاصيل",
          control: () => nested.value
            ? h(Type as Component, { ...(id.value && { id: id.value }), "data-extra": "kept" })
            : h(Input as Component),
        },
      });
      try {
        const label = wrapper.get<HTMLLabelElement>("label.field__label").element;
        expect(label.control).toBe(wrapper.get("input").element);
        nested.value = true;
        await nextTick();
        const input = wrapper.get("input").element;
        const host = wrapper.get("[data-extra]").element;
        for (const supplied of ["consent", "other", undefined, "consent"]) {
          id.value = supplied;
          await nextTick();
          expect(wrapper.get("input").element).toBe(input);
          expect(host.getAttribute("data-extra")).toBe("kept");
          expect(host.id).toBe(supplied ?? "");
          expect(input.id).toBeTruthy();
          expect(document.getElementById(input.id)).toBe(input);
          expect(document.querySelectorAll('[id="consent"]')).toHaveLength(1);
          expect(label.control).toBe(input);
          expect(input.name).toBe("consent");
          expect(input.getAttribute("aria-describedby")).toBe(wrapper.get(".field__help").element.id);
        }
        label.click();
        await nextTick();
        expect(input.checked).toBe(true);
        nested.value = false;
        await nextTick();
        expect(label.control).toBe(wrapper.get("input").element);
        expect(label.htmlFor).toBe("consent");
      } finally {
        wrapper.unmount();
      }
    },
  );

  it("delivers identity and updates to the current controlled text", async () => {
    const edits: string[] = [];
    const request = (value: string) => edits.push(value);
    const wrapper = mount(Field as Component, {
      attachTo: document.body,
      props: { name: "email", id: "account", value: "قبل", onChange: request },
      slots: { label: "الحساب", control: () => h(Input as Component, { onChange: request }) },
    });
    try {
      const input = wrapper.get("input");
      expect(input.element.id).toBe("account");
      expect(input.element.name).toBe("email");
      expect(input.element.value).toBe("قبل");
      expect(wrapper.get("label").element.control).toBe(input.element);
      await input.setValue("بعد");
      expect(edits).toEqual(["بعد"]);
      expect(input.element.value).toBe("قبل");
      await wrapper.setProps({ id: "owner", name: "current", value: "بعد" });
      expect(input.element.value).toBe("بعد");
      expect(input.element.name).toBe("current");
      expect(input.element.id).toBe("owner");
      expect(wrapper.get("label").element.control).toBe(input.element);
    } finally {
      wrapper.unmount();
    }
  });

  it("links the label to a caller ID as the control changes and is replaced", async () => {
    const id = ref<string | undefined>("child");
    const generation = ref(0);
    const wrapper = mount(Field as Component, {
      attachTo: document.body,
      props: { name: "account", id: "field-id" },
      slots: {
        label: "الحساب",
        control: () => h(Input as Component, { key: generation.value, ...(id.value && { id: id.value }) }),
      },
    });
    try {
      for (const expected of ["child", "updated", "field-id", "replacement", "field-id"]) {
        if (expected === "replacement") generation.value++;
        id.value = expected === "field-id" ? undefined : expected;
        await nextTick();
        const control = wrapper.get("input").element;
        expect(control.id).toBe(expected);
        expect(wrapper.get("label").element.control).toBe(control);
        expect(control.labels?.[0]?.textContent).toBe("الحساب");
      }
    } finally {
      wrapper.unmount();
    }
  });

  it.each([["checkbox", Checkbox], ["switch", Switch]] as const)(
    "keeps the field label on a nested %s input through wrapper changes and remount",
    async (_, Type) => {
      const id = ref("child");
      const show = ref(true);
      const wrapper = mount(Field as Component, {
        attachTo: document.body,
        props: { name: "account" },
        slots: { label: "الحساب", control: () => show.value ? h(Type as Component, { id: id.value }) : null },
      });
      try {
        const label = wrapper.get<HTMLLabelElement>("label.field__label").element;
        for (const current of ["child", "updated", "replacement"]) {
          if (current === "replacement") {
            show.value = false;
            await nextTick();
            expect(label.control).toBeNull();
            show.value = true;
          }
          id.value = current;
          await nextTick();
          const input = wrapper.get("input").element;
          expect(input.id).toBeTruthy();
          expect(label.control).toBe(input);
          expect(Array.from(input.labels ?? [])).toContain(label);
          const checked = input.checked;
          label.click();
          expect(input.checked).toBe(!checked);
        }
      } finally {
        wrapper.unmount();
      }
    },
  );

  it("wires label[for] → slotted input id through provide/inject", () => {
    const wrapper = mount(Field as Component, {
      props: { name: "email" },
      slots: {
        label: "Email address",
        control: () => h(Input as Component, { "data-testid": "control" }),
        help: "Help text.",
      },
    });
    const label = wrapper.find("label.field__label");
    const input = wrapper.find("input");
    const forId = label.attributes("for");
    expect(forId).toBeTruthy();
    expect(input.attributes("id")).toBe(forId);
  });

  it("delivers the help id to the control's aria-describedby while not invalid", () => {
    const wrapper = mount(Field as Component, {
      props: { name: "email" },
      slots: {
        label: "Email",
        control: () => h(Input as Component),
        help: "Help text.",
      },
    });
    const helpId = wrapper.find(".field__help").attributes("id");
    expect(helpId).toBeTruthy();
    expect(wrapper.find("input").attributes("aria-describedby")).toBe(helpId);
  });

  it("switches aria-describedby to the error id when status=invalid", () => {
    const wrapper = mount(Field as Component, {
      props: { name: "email", status: "invalid" },
      slots: {
        label: "Email",
        control: () => h(Input as Component),
        help: "Help text.",
        error: "That address is not valid.",
      },
    });
    const errorId = wrapper.find(".field__error").attributes("id");
    expect(errorId).toBeTruthy();
    expect(wrapper.find("input").attributes("aria-describedby")).toBe(errorId);
  });

  it("keeps caller description references on standalone controls before and after mount", async () => {
    const attrs = { id: "caller", "aria-describedby": "external hint", "data-marker": "kept" };
    const markup = await renderToString(h(Input as Component, attrs));
    const dom = new DOMParser().parseFromString(markup, "text/html");
    const input = dom.querySelector("input")!;
    expect(input.id).toBe("caller");
    expect(input.getAttribute("data-marker")).toBe("kept");
    expect(input.getAttribute("aria-describedby")).toBe("external hint");
    const wrapper = mount(Input, { attrs });
    try {
      expect(wrapper.get("input").attributes("aria-describedby")).toBe("external hint");
    } finally {
      wrapper.unmount();
    }
  });

  it("preserves external descriptions as the Field changes its active description", async () => {
    const status = ref<"idle" | "invalid">("idle");
    const description = ref<string | undefined>("external hint");
    const wrapper = mount({
      setup: () => () => h(Field as Component, { name: "email", status: status.value }, {
        label: () => "الحساب",
        control: () => h(Input as Component, { "aria-describedby": description.value }),
        help: () => "شرح",
        error: () => "خطأ",
      }),
    });
    try {
      const input = wrapper.get("input").element;
      const help = wrapper.get(".field__help").element.id;
      const error = wrapper.get(".field__error").element.id;
      const ids = () => input.getAttribute("aria-describedby")?.split(/\s+/).sort();
      expect(ids()).toEqual(["external", "hint", help].sort());
      status.value = "invalid";
      await nextTick();
      expect(ids()).toEqual(["external", "hint", error].sort());
      description.value = undefined;
      await nextTick();
      expect(ids()).toEqual([error]);
      expect(wrapper.get("input").element).toBe(input);
    } finally {
      wrapper.unmount();
    }
  });

  it("renders a standalone Input without generated ids (no provider)", () => {
    const wrapper = mount(Input as Component, {});
    expect(wrapper.find("input").attributes("id")).toBeUndefined();
    expect(
      wrapper.find("input").attributes("aria-describedby"),
    ).toBeUndefined();
  });
});
