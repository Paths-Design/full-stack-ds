import { createApp, h, shallowRef } from "vue";
import { Stack, Text, Field, Input, Switch, Button, Divider } from "@fsds/vue";
import "@fsds/tokens/tokens.css";
import "@fsds/vue/styles.css";
import "../shell.css";
import { webSession } from "../web.mjs";

const state = shallowRef();
const session = webSession(value => { state.value = value; });

function render(node) {
  const [[type, body]] = Object.entries(node);
  const { children, ...props } = body.props ?? {};
  const update = value => session.update(props.name, value);
  switch (type) {
    case "fsds.Stack":
      return h(Stack, { ...props, className: body.frame ? "trail-" + body.frame : undefined }, () => children.map(render));
    case "app.Panorama":
      return h("img", { class: "panorama", alt: "", src: state.value.scene });
    case "fsds.Text":
      return h(Text, { ...props, as: props.variant === "headline" ? "h1" : "p" }, () => children);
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
        name: props.name, checked: state.value.values.get(props.name) ?? props.defaultChecked, onChange: update,
      });
    case "fsds.Divider":
      return h(Divider);
    default:
      throw Error("Unsupported component " + type);
  }
}

createApp({
  render() {
    const { style, mode, current, status, tree } = state.value;
    return h("div", { style, "data-theme": mode }, [
      h("section", { key: current }, [
        status && h("div", { role: "status" }, status), render(tree),
      ]),
    ]);
  },
}).mount("#app");
