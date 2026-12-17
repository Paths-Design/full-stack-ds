import { Stack, Text, Field, Input, Switch, Button, Divider } from "@fsds/vue";
import { h } from "vue";
import { layerAttributes } from "../layer-design.mjs";
import { bindingStyle } from "../bindings.mjs";
import { Starter } from "./starter.js";
import { starters } from "../starters.mjs";
import { materialize } from "../properties.mjs";

// The inspector can associate a rendered control with its authored template.
export function renderer(state, session, attributes = () => ({})) {
  function render(node, freeParent = false) {
    const [[type, body]] = Object.entries(node);
    const design = layerAttributes(type, body.design, freeParent);
    const appearance = bindingStyle(type.slice(5), body.bindings, state.value.palette, state.value.layout);
    if (body.usage === "starter") {
      const name = type.slice(5);
      const instance = h(Starter, { name, edits: body.edits, appearance, key: name });
      // Keep the whole composition selectable as one Stack child. Controls
      // are interactive in the app, inert on the Designer editing surface.
      return h("div", { ...design, ...attributes(body), "data-usage": name },
        body.designerId ? [h("div", { inert: true }, [instance])] : [instance]);
    }
    const { children, ...rest } = body.props ?? {};
    const props = { ...rest, ...design, ...materialize(starters[type.slice(5)], body.edits, true), ...attributes(body) };
    if (appearance) props.style = [props.style, appearance];
    const update = value => session.update(props.name, value);
    switch (type) {
      case "fsds.Stack":
        return h(Stack, { ...props, className: body.frame ? "trail-" + body.frame : undefined }, () => children.map(child => render(child, body.design?.layout === "free")));
      case "app.Panorama":
        return h("img", { ...props, class: "panorama", alt: "", src: state.value.scene });
      case "fsds.Text":
        return h(Text, { ...props, as: props.as ?? (props.variant === "headline" ? "h1" : "p") }, () => children);
      case "fsds.Button":
        return h(Button, { ...props, onClick: () => session.activate(body) }, () => children);
      case "fsds.Field":
        return h(Field, props, {
          label: () => body.slots.label,
          control: () => render(body.slots.control),
        });
      case "fsds.Input":
        return h(Input, { ...props, value: state.value.values.get(props.name) ?? "", onChange: update });
      case "fsds.Switch":
        return h(Switch, {
          ...props, checked: state.value.flags.get(props.name) ?? props.defaultChecked, onChange: update,
        });
      case "fsds.Divider":
        return h(Divider,props);
      default:
        throw Error("Unsupported component " + type);
    }
  }
  return render;
}

export function appView(state, render) {
  const { style, mode, current, status, tree } = state.value;
  return h("div", { style, "data-theme": mode }, [
    h("section", { key: current }, [
      status && h("div", { role: "status" }, status), render(tree),
    ]),
  ]);
}
