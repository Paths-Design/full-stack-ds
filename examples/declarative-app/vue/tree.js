import { createSSRApp, h, reactive } from "vue";
import { Stack, Text, Field, Input, Switch, Divider, Button, Progress } from "@fsds/vue";

export function application(tree, prefix, existing = new Map()) {
  const values = reactive(existing);
  function render(node, initial) {
    const [[type, body]] = Object.entries(node);
    const { children, ...props } = body.props ?? {};
    const value = values.has(props.name) ? values.get(props.name) : initial;
    const update = next => values.set(props.name, next);
    switch (type) {
      case "fsds.Stack":
        return h(Stack, { ...props, className: body.frame ? "trail-" + body.frame : undefined }, () => children.map(child => render(child)));
      case "app.Panorama": return h("img", { class: "panorama", alt: "", src: body.src });
      case "fsds.Text": return h(Text, { ...props, as: props.variant === "headline" ? "h1" : "p" }, () => children);
      case "fsds.Button":
        if (body.action === "save") return h("span", {"data-save":""}, [h(Button,props,()=>children)]);
        return h("a", { class: "button button--medium button--" + props.variant, href: body.href }, children);
      case "fsds.Field": return h(Field, props, { label: () => body.slots.label, control: () => render(body.slots.control, body.initial) });
      case "fsds.Input": return h(Input, { ...props, value: value ?? "", onChange: update });
      case "fsds.Switch": return h(Switch, { name: props.name, checked: value ?? props.defaultChecked, onChange: update });
      case "fsds.Progress": return h(Progress,props);
      case "fsds.Divider": return h(Divider);
      default: throw Error("Unsupported component " + type);
    }
  }
  const app = createSSRApp({ render: () => render(tree) });
  app.config.idPrefix = prefix;
  return app;
}
