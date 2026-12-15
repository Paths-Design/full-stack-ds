import { createApp, h, nextTick, reactive, ref } from "vue";
import { Stack, Text, Field, Input, Switch, Button, Divider } from "@fsds/vue";
import "@fsds/tokens/tokens.css";
import "@fsds/vue/styles.css";
import "./shell.css";

// Keep authored text outside the HTML parser, including literal script tags.
const bytes = Uint8Array.from(atob(__APP_DOCUMENT__), char => char.charCodeAt(0));
const app = JSON.parse(new TextDecoder().decode(bytes));
const pages = new Map(app.pages.map(page => [page.name, page.tree]));
const current = ref(app.start);
const values = reactive(new Map());

const mode = ref("day");

function activate(body) {
  if (body.action === "theme") {
    mode.value = mode.value === "day" ? "night" : "day";
    return;
  }
  for (const [key, value] of Object.entries(body.set ?? {})) values.set(key, value);
  current.value = body.goto;
  nextTick(() => {
    document.querySelector("main").focus();
    window.scrollTo(0, 0);
  });
}

function render(node) {
  const [[type, body]] = Object.entries(node);
  const { children, ...props } = body.props ?? {};
  const update = value => values.set(props.name, value);
  switch (type) {
    case "fsds.Stack":
      return h(Stack, { ...props, className: body.frame ? "trail-" + body.frame : undefined }, () => children.map(render));
    case "app.Panorama":
      return h("img", { class: "panorama", alt: "", src: "data:image/svg+xml;base64," + app.artwork[mode.value] });
    case "fsds.Text":
      return h(Text, { ...props, as: props.variant === "headline" ? "h1" : "p" }, () => children);
    case "fsds.Button":
      return h(Button, { ...props, onClick: () => activate(body) }, () => children);
    case "fsds.Field":
      return h(Field, props, {
        label: () => body.slots.label,
        control: () => render(body.slots.control),
      });
    case "fsds.Input":
      return h(Input, { ...props, value: values.get(props.name) ?? "", onChange: update });
    case "fsds.Switch":
      return h(Switch, {
        name: props.name, checked: values.get(props.name) ?? props.defaultChecked, onChange: update,
      });
    case "fsds.Divider":
      return h(Divider);
    default:
      throw Error("Unsupported component " + type);
  }
}

document.title = app.title;
createApp({
  render() {
    const palette = app.themes[mode.value];
    const style = Object.fromEntries(Object.entries(palette).map(([key, value]) => ["--" + key, value]));
    for (const [key, value] of Object.entries(app.layout)) style["--trail-" + key] = value + "px";
    return h("div", { style, "data-theme": mode.value }, [
      h("section", { key: current.value }, [render(pages.get(current.value))]),
    ]);
  },
}).mount("#app");
